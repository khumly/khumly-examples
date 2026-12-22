# Notice

## What the MIT licence covers

The [MIT licence](LICENSE) (Copyright (c) 2026 Khumly) covers the files in this repository: the example code, configuration and documentation in every folder. You may use,
copy, change and share them under that licence.

## What it does not cover

These examples is a client: it talks to services that Khumly runs. Those services are not open source, and the MIT licence
of this repository does not cover them:

- the Khumly service and your Khumly account (khumly.com, my.khumly.com);
- the Khumly Agent API (`agent.khumly.com`) and Khumly's other APIs (`api.khumly.com`);
- Khumly's hosted MCP server (`mcp.khumly.com`) and its tools;
- the plugin library index, the marketplace and the data they return;
- the AI models, assistants and studios that Khumly offers;
- the Khumly name, logo and brand (see [TRADEMARKS.md](TRADEMARKS.md)).

You use them under Khumly's terms of use, [khumly.com/terms](https://khumly.com/terms), and its privacy policy,
[khumly.com/privacy](https://khumly.com/privacy). An API key acts as its owner and spends the owner's credits.

## Third-party software

Nothing from third parties is bundled in this repository: no third-party code is copied into it. `npm install` and
`pip install` fetch these packages, each under its own licence:

| Package | Licence | Used in |
|---|---|---|
| `@khumly/agent` | MIT | Khumly's own TypeScript SDK: `odoo-sales-insights/`, `line-oa-bridge/`, `slack-bot/`, `shopify-orders/` |
| `khumly` | MIT | Khumly's own Python SDK: `erpnext-python/` |
| `openai` (npm and PyPI) | Apache-2.0 | `openai-compatible/`, a chat-completions client library |
| `wrangler`, `@cloudflare/workers-types` | MIT OR Apache-2.0 | development: `line-oa-bridge/`, `slack-bot/` |
| `typescript` | Apache-2.0 | development: type checks |
| `@types/node` | MIT | development: Node.js types |

`curl/` needs `curl` and `jq` on your machine; `google-sheets/` runs in Google Apps Script and needs nothing else.
