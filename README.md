# Khumly Agent API examples: connect an AI agent to your ERP, shop, chat and spreadsheets

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**This repository holds small, runnable examples that connect real systems to the Khumly Agent API, the REST API of
your own Khumly AI agent.** Each folder shows one integration end to end (Odoo, ERPNext, Shopify, a LINE Official
Account, Slack, Google Sheets, curl and chat-completions clients) with the official Python and TypeScript SDKs.

Every example runs on its own · keys from the environment, never the code · webhooks verified · MIT licence

[Examples on the docs site](https://agent.khumly.com/docs/examples) · [Docs](https://agent.khumly.com/docs) ·
[API reference](https://agent.khumly.com/docs/api) · [OpenAPI 3.1](https://agent.khumly.com/v1/openapi.json) ·
[Python SDK](https://github.com/khumly/khumly-python) · [TypeScript SDK](https://github.com/khumly/khumly-js) ·
[MCP connector](https://github.com/khumly/khumly-mcp)

| Folder | What | Stack |
|---|---|---|
| [curl](curl/) | run, send + stream, upload an image and ask about it | curl + jq, PowerShell |
| [odoo-sales-insights](odoo-sales-insights/) | today's Odoo sales orders → an owner's report | Node, TypeScript SDK |
| [erpnext-python](erpnext-python/) | ERPNext Sales Invoices → a finance summary, posted back as a Comment | Python SDK |
| [google-sheets](google-sheets/) | `=KHUMLY(prompt, range)` in any cell | Apps Script |
| [line-oa-bridge](line-oa-bridge/) | a LINE Official Account answered by your agent, one session per user, photos too | edge worker (`wrangler`) |
| [slack-bot](slack-bot/) | mention the bot, it answers in the thread | edge worker (`wrangler`) |
| [openai-compatible](openai-compatible/) | chat-completions client libraries, n8n, LangChain | Node, Python |
| [shopify-orders](shopify-orders/) | `orders/create` webhook → a fulfilment note for the warehouse | Node, TypeScript SDK |

Each folder has its own README. Three of them are also their own repositories:
[khumly-line-oa-starter](https://github.com/khumly/khumly-line-oa-starter),
[khumly-odoo-agent](https://github.com/khumly/khumly-odoo-agent) (Odoo and ERPNext) and
[khumly-shopify-webhook](https://github.com/khumly/khumly-shopify-webhook).

## Install

```sh
git clone https://github.com/khumly/khumly-examples.git && cd khumly-examples
```

The Node examples install the TypeScript SDK from npm, the Python one the Python SDK from PyPI. To add an SDK to your
own project:

```sh
npm install @khumly/agent
pip install khumly
```

## Quickstart (30 seconds)

1. Create a key at [my.khumly.com/developers](https://my.khumly.com/developers) ("API and SDK"): it is shown once.
2. Run the curl example:

```sh
cd khumly-examples/curl
export KHUMLY_API_KEY="khk_..."
./quickstart.sh            # or .\quickstart.ps1 on Windows
```

Then pick the folder closest to your system. Node examples: `npm install`, then `npm run typecheck` or `npm start`;
Python: `pip install -r requirements.txt`.

## What the examples show

| Capability of the Agent API | Example |
|---|---|
| One task, one answer (`POST /v1/run`) | [curl](curl/), [odoo-sales-insights](odoo-sales-insights/), [erpnext-python](erpnext-python/), [shopify-orders](shopify-orders/) |
| Streaming a turn (server-sent events) | [curl](curl/) |
| Sessions and messages that wait for the answer | [line-oa-bridge](line-oa-bridge/), [slack-bot](slack-bot/), [google-sheets](google-sheets/) |
| Images from your users (`POST /v1/uploads`) | [curl](curl/), [line-oa-bridge](line-oa-bridge/) |
| One session per customer or thread | [line-oa-bridge](line-oa-bridge/), [slack-bot](slack-bot/) |
| Webhooks verified before the agent sees anything | [line-oa-bridge](line-oa-bridge/), [slack-bot](slack-bot/), [shopify-orders](shopify-orders/) |
| Personal data kept at home | [odoo-sales-insights](odoo-sales-insights/), [erpnext-python](erpnext-python/), [shopify-orders](shopify-orders/) |
| The standard chat-completions format (`POST /v1/chat/completions`) | [openai-compatible](openai-compatible/) |

## Rules every example follows

- Keys come from environment variables or a secret store, never from the code.
- Webhooks (LINE, Slack, Shopify) are verified by their signature before anything reaches the agent.
- Only what the task needs is sent: the Shopify example sends no customer name, phone or address.
- The agent asks before actions with consequences; a person answers at `GET /v1/approvals` or on khumly.com/ai.

## REST API, SDK, MCP connector or remote MCP URL: which one?

| You want to | Use | Where | Status today |
|---|---|---|---|
| Call your agent from any language, a low-code tool or `curl` | **REST API** (Agent API v1) | `https://agent.khumly.com/v1`, described by [OpenAPI 3.1](https://agent.khumly.com/v1/openapi.json) | Live; needs an API key |
| Call your agent from Python or TypeScript, with retries, streaming and types | **SDK** | [`khumly`](https://github.com/khumly/khumly-python) on PyPI, [`@khumly/agent`](https://github.com/khumly/khumly-js) on npm | Live; needs an API key |
| Let an AI app that supports remote MCP servers (Claude, ChatGPT, Cursor, VS Code, Claude Code) search Khumly | **Remote MCP URL** | `https://mcp.khumly.com/mcp` (Streamable HTTP) | Live for the public, read-only tools; no key |
| Connect an MCP client that only runs local (stdio) servers | **MCP connector** | [`@khumly/mcp`](https://github.com/khumly/khumly-mcp) | Ready in its repository; not on npm yet |
| Give an MCP client your own assistant's tools (Flows, the studios, plugin search) | Remote MCP URL or the connector, with an API key that has the `mcp` scope | as above | Being rolled out: until it reaches your account, the server answers with the public tools only |

The REST API also has endpoints the SDKs do not wrap yet, such as Book Studio (`/v1/books`) and Audio Studio
(`/v1/audio`): see the [API reference](https://agent.khumly.com/docs/api).

## FAQ

### What is Khumly?

Khumly is an AI platform where people get real work done with their own AI agent, Khumly Agent, and sell and earn on
the Khumly marketplace. Developers connect to it in three ways: the Agent API (REST), the official SDKs for Python and
TypeScript, and Khumly's Model Context Protocol (MCP) server. Khumly is built by a Southeast Asian team, open first in
Singapore and Malaysia.

### Which example should I start with?

Start with [curl](curl/) to see the API in one minute. Then take the folder closest to your system: an ERP report
([odoo-sales-insights](odoo-sales-insights/), [erpnext-python](erpnext-python/)), a chat channel
([line-oa-bridge](line-oa-bridge/), [slack-bot](slack-bot/)), a shop webhook ([shopify-orders](shopify-orders/)), a
spreadsheet ([google-sheets](google-sheets/)), or a tool you already use with the chat-completions format
([openai-compatible](openai-compatible/)).

### Can I use Khumly from n8n or LangChain?

Yes: both can call the chat-completions endpoint with base URL `https://agent.khumly.com/v1`, your Khumly key and
model `khumly-agent`. The [openai-compatible](openai-compatible/) folder shows how.

### How is the Khumly Agent API different from a model API?

A model API returns text. The Agent API runs your whole Khumly agent for every message: it can read the images you
send, use its tools and plugins, write files to its workspace, and ask for approval before risky actions. You send the
task; the agent does the work and gives you the result. It is the same agent, with the same sessions, files and
credits, as on [khumly.com/ai](https://khumly.com/ai).

### Is it free?

Yes, to start. The SDKs, the MCP connector and the examples are free and open source (MIT). The public tools of
Khumly's MCP server need no account and no key. New Khumly accounts get starter credits, so you can try the Agent API
without paying; after that, your agent's work is paid with credits.

### What does it cost?

The API itself costs nothing extra in v1. What your agent does is charged to your Khumly credits, exactly as on
khumly.com/ai. After the starter credits, pay as you go with top-up credits that never expire, or choose a monthly or
yearly plan. Each of the assistant's tools says how it is paid: `free` (never uses credits), `metered` (steps that use
AI or media spend credits as they run) or `estimate_first` (you get the price first, and paid work starts only with
the price you accepted). Current prices, in your currency: [khumly.com/pricing](https://khumly.com/pricing). How
pay-as-you-go credits work for the API:
[agent.khumly.com/docs/guides/pay-as-you-go-agent-api](https://agent.khumly.com/docs/guides/pay-as-you-go-agent-api).

### Do I need an API key, and where do I get one?

For the Agent API and the SDKs, yes. Open [my.khumly.com/developers](https://my.khumly.com/developers) ("API and
SDK"), create a key, choose its scopes and copy it: it is shown once. The public MCP tools need no key. A key acts as
**you** and spends **your** credits: keep it on a server (never in a web page, a phone app or a repository), give it
only the scopes it needs, and revoke it there if it leaks. A revoked key stops working within a minute.

### Is there an OpenAPI spec for the Khumly Agent API?

Yes: OpenAPI 3.1 at [agent.khumly.com/v1/openapi.json](https://agent.khumly.com/v1/openapi.json). Use it with code
generators, API clients and AI tools that read OpenAPI. The human-readable reference is at
[agent.khumly.com/docs/api](https://agent.khumly.com/docs/api).

### How do I connect Claude Desktop to Khumly?

Add Khumly as a custom connector: **Settings → Connectors → Add custom connector**, name it `Khumly` and paste
`https://mcp.khumly.com/mcp`. No key is needed for the public tools. If you prefer a local (stdio) server in
`claude_desktop_config.json`, use the MCP connector [`@khumly/mcp`](https://github.com/khumly/khumly-mcp)
(ready in its repository, not on npm yet). Then ask, for example: *"Find a lo-fi beat pack on Khumly and give me the link."*

### Is Khumly open source?

The client code is: the SDKs, the MCP connector and the examples are MIT-licensed. The Khumly service, the Agent API,
the MCP server, the plugin library index, the models and the brand are not open source; you use them under
[Khumly's terms](https://khumly.com/terms). See [NOTICE.md](NOTICE.md) and [TRADEMARKS.md](TRADEMARKS.md).

## Links

- Khumly for developers: [khumly.com/developers](https://khumly.com/developers)
- Docs: [agent.khumly.com/docs](https://agent.khumly.com/docs) · API reference:
  [agent.khumly.com/docs/api](https://agent.khumly.com/docs/api)
- OpenAPI 3.1: [agent.khumly.com/v1/openapi.json](https://agent.khumly.com/v1/openapi.json)
- MCP server: `https://mcp.khumly.com/mcp` · Server Card:
  [mcp.khumly.com/mcp/server-card](https://mcp.khumly.com/mcp/server-card)
- API keys: [my.khumly.com/developers](https://my.khumly.com/developers) · Pricing:
  [khumly.com/pricing](https://khumly.com/pricing) · Help: [khumly.com/help](https://khumly.com/help)
- Repositories: [khumly-python](https://github.com/khumly/khumly-python) ·
  [khumly-js](https://github.com/khumly/khumly-js) · [khumly-mcp](https://github.com/khumly/khumly-mcp) ·
  [khumly-examples](https://github.com/khumly/khumly-examples)
- For language models: [llms.txt](llms.txt) (this repository) and
  [agent.khumly.com/llms.txt](https://agent.khumly.com/llms.txt)

## License, trademarks and security

The code in this repository is open source under the [MIT licence](LICENSE). The Khumly service, the Agent API, the
MCP server, the plugin library index, the models and the brand are not: see [NOTICE.md](NOTICE.md) and
[TRADEMARKS.md](TRADEMARKS.md). Found a security problem? Please report it privately: [SECURITY.md](SECURITY.md).

Khumly is built by a Southeast Asian team, open first in Singapore and Malaysia.

## Other languages

### ภาษาไทย

repo นี้รวมตัวอย่างสั้นๆ ที่รันได้จริง สำหรับต่อระบบจริงเข้ากับ AI agent ของคุณบน Khumly ผ่าน Khumly Agent API: Odoo, ERPNext, Shopify, LINE Official Account, Slack, Google Sheets, curl และไลบรารีที่ใช้รูปแบบ chat-completions

- เริ่มจาก: สร้างคีย์ที่ [my.khumly.com/developers](https://my.khumly.com/developers) ตั้งเป็น `KHUMLY_API_KEY` แล้วรัน `./quickstart.sh` ในโฟลเดอร์ `curl`
- แต่ละโฟลเดอร์มีคำอธิบายของตัวเอง คู่มือภาษาไทย: [agent.khumly.com/docs/th/examples](https://agent.khumly.com/docs/th/examples)

### Bahasa Melayu

Repositori ini mengandungi contoh kecil yang boleh dijalankan untuk menyambungkan sistem sebenar kepada ejen AI Khumly anda melalui Khumly Agent API: Odoo, ERPNext, Shopify, LINE Official Account, Slack, Google Sheets, curl dan pustaka format chat-completions.

- Mula: cipta kunci di [my.khumly.com/developers](https://my.khumly.com/developers), tetapkan `KHUMLY_API_KEY`, kemudian jalankan `./quickstart.sh` dalam folder `curl`.
- Setiap folder ada README sendiri. Dokumentasi: [agent.khumly.com/docs/examples](https://agent.khumly.com/docs/examples)

### Bahasa Indonesia

Repositori ini berisi contoh kecil yang bisa dijalankan untuk menghubungkan sistem nyata ke agen AI Khumly Anda melalui Khumly Agent API: Odoo, ERPNext, Shopify, LINE Official Account, Slack, Google Sheets, curl, dan pustaka format chat-completions.

- Mulai: buat kunci di [my.khumly.com/developers](https://my.khumly.com/developers), atur `KHUMLY_API_KEY`, lalu jalankan `./quickstart.sh` di folder `curl`.
- Setiap folder punya README sendiri. Dokumentasi: [agent.khumly.com/docs/examples](https://agent.khumly.com/docs/examples)

### Tiếng Việt

Kho này chứa các ví dụ nhỏ, chạy được ngay, để kết nối hệ thống thật với AI agent Khumly của bạn qua Khumly Agent API: Odoo, ERPNext, Shopify, LINE Official Account, Slack, Google Sheets, curl và các thư viện dùng định dạng chat-completions.

- Bắt đầu: tạo khóa tại [my.khumly.com/developers](https://my.khumly.com/developers), đặt `KHUMLY_API_KEY`, rồi chạy `./quickstart.sh` trong thư mục `curl`.
- Mỗi thư mục có README riêng. Tài liệu: [agent.khumly.com/docs/examples](https://agent.khumly.com/docs/examples)

### 简体中文

本仓库收录可直接运行的小型示例，通过 Khumly Agent API 把真实系统连接到你自己的 Khumly AI 智能体：Odoo、ERPNext、Shopify、LINE 官方账号、Slack、Google Sheets、curl，以及使用 chat-completions 格式的客户端库。

- 开始：在 [my.khumly.com/developers](https://my.khumly.com/developers) 创建密钥，设置 `KHUMLY_API_KEY`，然后在 `curl` 文件夹中运行 `./quickstart.sh`。
- 每个文件夹都有自己的 README。文档：[agent.khumly.com/docs/examples](https://agent.khumly.com/docs/examples)
