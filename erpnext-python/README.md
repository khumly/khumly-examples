# ERPNext invoice summary (Python)

Reads the submitted Sales Invoices of a day from ERPNext / Frappe over its REST API, sums them up, and asks your
Khumly agent for a short finance summary: sales and returns, who drove them, money still to collect, what needs
attention. Optionally posts the summary back to ERPNext as a Comment on any document. Standard library plus the
`khumly` SDK (itself dependency-free).

## Setup

1. ERPNext: **User → API Access → Generate Keys** (a user that can read Sales Invoice; to post comments, also create
   Comment).
2. Khumly: **my.khumly.com → "API and SDK"** → create a key (scope `chat`).

```sh
pip install -r requirements.txt     # also fetches the khumly SDK (see requirements.txt)

export ERPNEXT_URL="https://erp.example.com"
export ERPNEXT_API_KEY="…"
export ERPNEXT_API_SECRET="…"
export KHUMLY_API_KEY="khk_…"

python summary.py --dry-run          # check the ERPNext side, no agent call
python summary.py                    # today's summary
python summary.py --date 2026-12-14 --items --language English
python summary.py --comment-doctype Company --comment-name "My Company"
```

`--items` also reads the line items of the 50 largest invoices (one request each) to add top items.

`--comment-doctype` / `--comment-name` post the summary as a Comment on that document (for example the Company, or a
"Daily Report" doctype of your own), so the team sees it inside ERPNext.

## How it works

- `GET /api/resource/Sales Invoice?fields=[…]&filters=[["posting_date","=",day],["docstatus","=",1]]` with
  `Authorization: token <key>:<secret>`.
- Totals by status, customer, customer group and territory are computed locally; only those go to the agent.
- `Khumly().run(prompt, timeout=300)` gets the summary in one call.
- `POST /api/resource/Comment` with `comment_type: "Comment"` posts it back.

Run it from cron at the end of the day, or wrap it in an ERPNext Server Script / scheduler event that calls this as a
small service.
