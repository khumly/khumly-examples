# Shopify orders → fulfilment notes

A small Node server for Shopify's `orders/create` webhook. For each new order your Khumly agent drafts a fulfilment
note for the warehouse: a picking list, packing advice, the delivery method, and flags to check before shipping
(unpaid, odd quantities, a customer note asking for something). The note is printed and, if you give an Admin API
token, saved on the order as the metafield `khumly.fulfilment_note` (the customer's own note is never overwritten).

- **HMAC verified** (`X-Shopify-Hmac-Sha256`) on the raw body before anything is parsed.
- **Answers Shopify first** (it wants a 200 within 5 s), then works; duplicate deliveries (`X-Shopify-Webhook-Id`)
  are handled once.
- **Privacy by default**: only what the warehouse needs goes to the agent: items, SKUs, weights, shipping method,
  city/province/country, the order note. No name, email, phone or street address.

## Setup

1. Khumly: create a key at **my.khumly.com → "API and SDK"** (scope `chat`).
2. Shopify admin → **Settings → Notifications → Webhooks → Create webhook**: event *Order creation*, format JSON, URL
   `https://<your-server>/webhooks/orders-create`. Copy the signing secret shown under the webhook list.
   (Or with a custom app: subscribe `orders/create` and use the app's API secret.)
3. Optional, to save notes on orders: a custom app with the `write_orders` scope; copy its Admin API access token.

```sh
npm install

export SHOPIFY_WEBHOOK_SECRET="…"
export KHUMLY_API_KEY="khk_…"
# optional
export SHOPIFY_SHOP="my-shop.myshopify.com"
export SHOPIFY_ADMIN_TOKEN="shpat_…"

npm start            # listens on :8080 (PORT to change)
```

For local testing expose the port with a tunnel (for example `ngrok http 8080`) and use
that URL in Shopify, then place a test order.

| Variable | Default | |
|---|---|---|
| `NOTE_LANGUAGE` | `English` | the note's language |
| `SHOPIFY_API_VERSION` | `2026-10` | Admin GraphQL version for saving the note |
| `PORT` | `8080` | |

Show the metafield to staff: Shopify admin → **Settings → Custom data → Orders → Add definition**, namespace and key
`khumly.fulfilment_note`, type multi-line text.
