# Odoo sales insights

Pulls today's confirmed `sale.order` records (and their lines) from Odoo over JSON-RPC, sums them up locally, and asks
your Khumly agent for a short report: headline numbers, who and what drove sales, anything unusual, three actions for
tomorrow. Only totals and names go to the agent, never the raw database.

Works with Odoo 14–18, Odoo.sh and Odoo Online.

## Setup

1. Odoo: **Settings → Users → your user → Account Security → New API Key**. The key must belong to a user who can read
   Sales.
2. Khumly: **my.khumly.com → "API and SDK" → create key** (scope `chat` is enough).
3. Node 22.6 or newer (it runs the TypeScript file directly).

```sh
npm install

export ODOO_URL="https://mycompany.odoo.com"
export ODOO_DB="mycompany"
export ODOO_USER="me@example.com"
export ODOO_API_KEY="…"
export KHUMLY_API_KEY="khk_…"

npm run dry-run          # check the Odoo side: prints the data, calls no agent
npm start                # the report
node --experimental-strip-types index.ts --date 2026-12-14   # another day
```

| Variable | Default | |
|---|---|---|
| `ODOO_TZ` | `Asia/Singapore` | the day boundaries ("today") are in this zone |
| `REPORT_LANGUAGE` | `English` | the report's language |

## Run it every morning

Use cron (or Windows Task Scheduler) and send the output where you like, or let Khumly run it: a Khumly schedule
(`khumly.schedules.create`) can run a prompt every day, but it cannot reach your Odoo by itself, so a cron job on your
server that runs this script is the simplest reliable setup:

```cron
30 21 * * *  cd /opt/odoo-insights && node --experimental-strip-types index.ts >> report.log 2>&1
```

## How it works

1. `common.authenticate` with the API key gives the user id.
2. `object.execute_kw("sale.order", "search_read", …)` for orders with `date_order` inside today (Odoo stores UTC, so
   the script converts the local day to UTC bounds) and `state in (sale, done)`.
3. The lines of those orders give the top products.
4. `khumly.run(prompt, { timeout: 300 })` sends one message with the JSON summary and waits for the answer.
