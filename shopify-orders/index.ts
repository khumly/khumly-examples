// Shopify orders/create webhook → your Khumly agent drafts a fulfilment note for the warehouse.
//
//   SHOPIFY_WEBHOOK_SECRET=… KHUMLY_API_KEY=khk_… node --experimental-strip-types index.ts
//   (optional) SHOPIFY_SHOP=my-shop.myshopify.com SHOPIFY_ADMIN_TOKEN=shpat_… : save the note on the order
import { createHmac, timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage } from "node:http";
import { Khumly, KhumlyError } from "@khumly/agent";

interface ShopifyOrder {
  id: number;
  admin_graphql_api_id: string;
  name: string;
  created_at: string;
  currency: string;
  total_price: string;
  financial_status: string | null;
  note: string | null;
  tags: string;
  line_items: Array<{ title: string; variant_title: string | null; sku: string | null; quantity: number; grams: number; requires_shipping: boolean; fulfillable_quantity: number }>;
  shipping_lines: Array<{ title: string }>;
  shipping_address: { city?: string; province?: string; country_code?: string; zip?: string } | null;
  note_attributes: Array<{ name: string; value: string }>;
}

const SECRET = process.env.SHOPIFY_WEBHOOK_SECRET;
if (!SECRET) {
  console.error("Set SHOPIFY_WEBHOOK_SECRET (see README.md)");
  process.exit(1);
}
const PORT = Number(process.env.PORT ?? 8080);
const SHOP = process.env.SHOPIFY_SHOP;
const ADMIN_TOKEN = process.env.SHOPIFY_ADMIN_TOKEN;
const API_VERSION = process.env.SHOPIFY_API_VERSION ?? "2026-10";
const LANGUAGE = process.env.NOTE_LANGUAGE ?? "English";
const MAX_BODY = 2 * 1024 * 1024;

const khumly = new Khumly(); // KHUMLY_API_KEY
const seen = new Set<string>(); // webhook ids already handled (Shopify may deliver twice)

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const parts: Buffer[] = [];
    let size = 0;
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new Error("body too large"));
        req.destroy();
      } else parts.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(parts)));
    req.on("error", reject);
  });
}

/** X-Shopify-Hmac-Sha256 = base64(HMAC-SHA256(webhook secret, raw body)). */
function validHmac(raw: Buffer, header: string | undefined): boolean {
  if (!header) return false;
  const expected = createHmac("sha256", SECRET!).update(raw).digest();
  const given = Buffer.from(header, "base64");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** What the warehouse needs, and nothing more: no customer name, email, phone or street address goes to the agent. */
function forAgent(o: ShopifyOrder) {
  return {
    order: o.name,
    created_at: o.created_at,
    total: `${o.total_price} ${o.currency}`,
    paid: o.financial_status,
    shipping: o.shipping_lines.map((s) => s.title),
    destination: o.shipping_address ? { city: o.shipping_address.city, province: o.shipping_address.province, country: o.shipping_address.country_code, zip: o.shipping_address.zip } : null,
    customer_note: o.note,
    note_attributes: o.note_attributes,
    tags: o.tags,
    items: o.line_items
      .filter((i) => i.requires_shipping)
      .map((i) => ({ title: i.title, variant: i.variant_title, sku: i.sku, qty: i.quantity, grams: i.grams })),
  };
}

async function draftNote(o: ShopifyOrder): Promise<string> {
  const prompt = [
    `A new Shopify order came in. Write a fulfilment note for the warehouse team in ${LANGUAGE}:`,
    "1) a picking list (SKU, item, quantity), 2) packing advice (fragile items, total weight, box size),",
    "3) the delivery method and anything time-sensitive, 4) flags to check before shipping (unpaid, unusual quantity,",
    "a customer note that asks for something). Short, scannable, no greeting.",
    "",
    "Order (JSON):",
    JSON.stringify(forAgent(o)),
  ].join("\n");
  const r = await khumly.run(prompt, { title: `Shopify ${o.name}`, timeout: 300 });
  if (r.state !== "done") throw new Error(`the agent failed: ${r.error}`);
  return r.outputText;
}

/** Saves the note on the order as the metafield khumly.fulfilment_note (the customer's own note is left alone). */
async function saveNote(o: ShopifyOrder, note: string): Promise<void> {
  if (!SHOP || !ADMIN_TOKEN) return;
  const res = await fetch(`https://${SHOP}/admin/api/${API_VERSION}/graphql.json`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-shopify-access-token": ADMIN_TOKEN },
    body: JSON.stringify({
      query: "mutation($m: [MetafieldsSetInput!]!) { metafieldsSet(metafields: $m) { userErrors { field message } } }",
      variables: { m: [{ ownerId: o.admin_graphql_api_id, namespace: "khumly", key: "fulfilment_note", type: "multi_line_text_field", value: note }] },
    }),
  });
  const body = (await res.json()) as { data?: { metafieldsSet?: { userErrors: Array<{ message: string }> } }; errors?: unknown };
  const errors = body.data?.metafieldsSet?.userErrors ?? [];
  if (!res.ok || body.errors || errors.length) throw new Error(`Shopify: ${JSON.stringify(body.errors ?? errors)}`);
}

async function handleOrder(o: ShopifyOrder): Promise<void> {
  const note = await draftNote(o);
  console.log(`\n===== ${o.name} =====\n${note}\n`);
  await saveNote(o, note);
  if (SHOP && ADMIN_TOKEN) console.log(`(saved on ${o.name} as metafield khumly.fulfilment_note)`);
}

createServer(async (req, res) => {
  if (req.method !== "POST" || req.url !== "/webhooks/orders-create") {
    res.writeHead(req.method === "GET" ? 200 : 404).end(req.method === "GET" ? "Khumly Shopify webhook is running" : "");
    return;
  }
  let raw: Buffer;
  try {
    raw = await readBody(req);
  } catch {
    res.writeHead(413).end();
    return;
  }
  if (!validHmac(raw, req.headers["x-shopify-hmac-sha256"] as string | undefined)) {
    res.writeHead(401).end("bad hmac");
    return;
  }
  // Shopify wants a 200 within 5 seconds: answer first, then work.
  res.writeHead(200).end("ok");
  const id = String(req.headers["x-shopify-webhook-id"] ?? "");
  if (id) {
    if (seen.has(id)) return;
    seen.add(id);
    if (seen.size > 5000) seen.delete(seen.values().next().value as string);
  }
  try {
    await handleOrder(JSON.parse(raw.toString("utf8")) as ShopifyOrder);
  } catch (e) {
    console.error(e instanceof KhumlyError ? `Khumly ${e.status} ${e.code}: ${e.message}` : e);
  }
}).listen(PORT, () => console.log(`listening on http://localhost:${PORT}/webhooks/orders-create`));
