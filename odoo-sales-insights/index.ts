// Odoo → Khumly: today's confirmed sales orders (JSON-RPC), analysed by your Khumly agent.
//
//   ODOO_URL=https://mycompany.odoo.com ODOO_DB=mycompany ODOO_USER=me@example.com ODOO_API_KEY=… \
//   KHUMLY_API_KEY=khk_… node --experimental-strip-types index.ts [--date 2026-12-15] [--dry-run]
import { Khumly, KhumlyError } from "@khumly/agent";

type Many2one = [number, string] | false;

interface SaleOrder {
  id: number;
  name: string;
  date_order: string;
  partner_id: Many2one;
  user_id: Many2one;
  team_id: Many2one;
  amount_untaxed: number;
  amount_total: number;
  currency_id: Many2one;
  state: string;
}

interface SaleOrderLine {
  order_id: Many2one;
  product_id: Many2one;
  product_uom_qty: number;
  price_subtotal: number;
}

function need(name: string): string {
  const v = process.env[name];
  if (!v) {
    console.error(`Set ${name} (see README.md)`);
    process.exit(1);
  }
  return v;
}

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const option = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

const ODOO_URL = need("ODOO_URL").replace(/\/+$/, "");
const ODOO_DB = need("ODOO_DB");
const ODOO_USER = need("ODOO_USER");
const ODOO_API_KEY = need("ODOO_API_KEY");
const TZ = process.env.ODOO_TZ ?? "Asia/Singapore";
const LANGUAGE = process.env.REPORT_LANGUAGE ?? "English";

/** One Odoo JSON-RPC call (the /jsonrpc endpoint: services "common" and "object"). */
async function rpc<T>(service: string, method: string, rpcArgs: unknown[]): Promise<T> {
  const res = await fetch(`${ODOO_URL}/jsonrpc`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", method: "call", params: { service, method, args: rpcArgs }, id: Date.now() }),
  });
  if (!res.ok) throw new Error(`Odoo HTTP ${res.status}`);
  const body = (await res.json()) as { result?: T; error?: { message: string; data?: { message?: string } } };
  if (body.error) throw new Error(`Odoo: ${body.error.data?.message ?? body.error.message}`);
  return body.result as T;
}

/** ms to add to a UTC time to get the wall clock in `tz` at that moment. */
function zoneOffset(at: number, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(at));
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(at / 1000) * 1000;
}

/** Odoo stores datetimes in UTC as "YYYY-MM-DD HH:MM:SS": the UTC bounds of one local day. */
function dayBounds(day: string, tz: string): [string, string] {
  const [y, m, d] = day.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d);
  const start = guess - zoneOffset(guess, tz);
  const end = start + 24 * 3600_000;
  const fmt = (t: number) => new Date(t).toISOString().slice(0, 19).replace("T", " ");
  return [fmt(start), fmt(end)];
}

const name = (v: Many2one) => (v ? v[1] : "—");
const round = (n: number) => Math.round(n * 100) / 100;

function topBy<T>(rows: T[], key: (r: T) => string, value: (r: T) => number, n = 10) {
  const sums = new Map<string, { total: number; count: number }>();
  for (const r of rows) {
    const k = key(r);
    const s = sums.get(k) ?? { total: 0, count: 0 };
    s.total += value(r);
    s.count += 1;
    sums.set(k, s);
  }
  return [...sums.entries()]
    .sort((a, b) => b[1].total - a[1].total)
    .slice(0, n)
    .map(([k, s]) => ({ name: k, total: round(s.total), count: s.count }));
}

async function main() {
  const day = option("--date") ?? new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
  const [from, to] = dayBounds(day, TZ);

  const uid = await rpc<number | false>("common", "authenticate", [ODOO_DB, ODOO_USER, ODOO_API_KEY, {}]);
  if (!uid) throw new Error("Odoo refused the login: check ODOO_USER and ODOO_API_KEY");
  const call = <T>(model: string, method: string, params: unknown[], kw: Record<string, unknown>) =>
    rpc<T>("object", "execute_kw", [ODOO_DB, uid, ODOO_API_KEY, model, method, params, kw]);

  const orders = await call<SaleOrder[]>(
    "sale.order",
    "search_read",
    [[["date_order", ">=", from], ["date_order", "<", to], ["state", "in", ["sale", "done"]]]],
    { fields: ["name", "date_order", "partner_id", "user_id", "team_id", "amount_untaxed", "amount_total", "currency_id", "state"], order: "amount_total desc", limit: 2000 },
  );
  const lines = orders.length
    ? await call<SaleOrderLine[]>("sale.order.line", "search_read", [[["order_id", "in", orders.map((o) => o.id)]]], {
        fields: ["order_id", "product_id", "product_uom_qty", "price_subtotal"],
        limit: 20000,
      })
    : [];

  const total = orders.reduce((s, o) => s + o.amount_total, 0);
  const data = {
    day,
    time_zone: TZ,
    currency: orders[0] ? name(orders[0].currency_id) : "",
    orders: orders.length,
    total: round(total),
    untaxed: round(orders.reduce((s, o) => s + o.amount_untaxed, 0)),
    average_order: orders.length ? round(total / orders.length) : 0,
    by_salesperson: topBy(orders, (o) => name(o.user_id), (o) => o.amount_total),
    by_team: topBy(orders, (o) => name(o.team_id), (o) => o.amount_total),
    top_customers: topBy(orders, (o) => name(o.partner_id), (o) => o.amount_total),
    top_products: topBy(lines, (l) => name(l.product_id), (l) => l.price_subtotal, 15),
    by_hour: topBy(orders, (o) => new Date(o.date_order.replace(" ", "T") + "Z").toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit" }), (o) => o.amount_total, 24),
    largest_orders: orders.slice(0, 10).map((o) => ({ ref: o.name, customer: name(o.partner_id), total: o.amount_total })),
  };

  if (flag("--dry-run")) {
    console.log(JSON.stringify(data, null, 2));
    return;
  }
  if (!orders.length) {
    console.log(`No confirmed sales orders on ${day}.`);
    return;
  }

  const khumly = new Khumly(); // KHUMLY_API_KEY
  const prompt = [
    `You are the sales analyst of this company. Below are today's confirmed Odoo sales orders (${day}, ${TZ}), already summed up.`,
    `Write a short report in ${LANGUAGE} for the owner: 1) the headline numbers, 2) who and what drove sales,`,
    "3) anything unusual (a big order, a quiet salesperson, an hour with no sales), 4) three concrete actions for tomorrow.",
    "Use plain words and bullet points. Do not invent numbers that are not in the data.",
    "",
    "Data (JSON):",
    JSON.stringify(data),
  ].join("\n");

  const r = await khumly.run(prompt, { title: `Odoo sales ${day}`, timeout: 300 });
  if (r.state === "failed") throw new Error(`the agent failed: ${r.error}`);
  console.log(r.outputText);
  console.error(`\n(session ${r.sessionId}: continue it on khumly.com/ai or with { sessionId })`);
}

main().catch((e) => {
  if (e instanceof KhumlyError) console.error(`Khumly ${e.status} ${e.code}: ${e.message}`);
  else console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
