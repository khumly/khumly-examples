# khumly-examples

**Small, real, runnable integrations of the Khumly Agent API: your own AI agent inside an ERP, a shop, a chat channel,
a spreadsheet or a script.**

[Docs](https://agent.khumly.com/docs) · [API reference](https://agent.khumly.com/docs/api) ·
[Examples on the docs site](https://agent.khumly.com/docs/examples) ·
[Python SDK](https://github.com/khumly/khumly-python) · [TypeScript SDK](https://github.com/khumly/khumly-js)

| Folder | What | Stack |
|---|---|---|
| [curl](curl/) | run, send + stream, upload an image and ask about it | curl + jq, PowerShell |
| [odoo-sales-insights](odoo-sales-insights/) | today's Odoo sales orders → an owner's report | Node, TypeScript SDK |
| [erpnext-python](erpnext-python/) | ERPNext Sales Invoices → a finance summary, posted back as a Comment | Python SDK |
| [google-sheets](google-sheets/) | `=KHUMLY(prompt, range)` in any cell | Apps Script |
| [line-oa-bridge](line-oa-bridge/) | a LINE Official Account answered by your agent, one session per user, photos too | edge worker (`wrangler`) |
| [slack-bot](slack-bot/) | mention the bot, it answers in the thread | edge worker (`wrangler`) |
| [openai-compatible](openai-compatible/) | the official `openai` packages, n8n, LangChain | Node, Python |
| [shopify-orders](shopify-orders/) | `orders/create` webhook → a fulfilment note for the warehouse | Node, TypeScript SDK |

Each folder has its own README and runs on its own.

## Install

Get a key at **my.khumly.com → "API and SDK"** and keep it in `KHUMLY_API_KEY` on your server.

The Node examples depend on the SDK from Khumly's own package host, so `npm install` inside a folder works today. To
add it to your own project:

```sh
npm install https://agent.khumly.com/sdk/khumly-agent-latest.tgz
pip install khumly --extra-index-url https://agent.khumly.com/pypi/simple/
```

Coming to the registries: `npm install @khumly/agent` and `pip install khumly`. The import names are the same.

## Quick start

```sh
git clone https://github.com/khumly/khumly-examples.git
cd khumly-examples/curl
export KHUMLY_API_KEY="khk_…"
./quickstart.sh            # or .\quickstart.ps1 on Windows
```

Then pick the folder closest to your system. Node examples: `npm install` then `npm run typecheck` or `npm start`;
Python: `pip install -r requirements.txt`.

## Rules every example follows

- Keys come from environment variables or a secret store, never from the code.
- Webhooks (LINE, Slack, Shopify) are verified by their signature before anything reaches the agent.
- Only what the task needs is sent: the Shopify example sends no customer name, phone or address.
- The agent asks before actions with consequences; a person answers at `GET /v1/approvals` or on khumly.com/ai.

## License

MIT, see [LICENSE](LICENSE).
