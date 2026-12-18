"""ERPNext → Khumly: submitted Sales Invoices of a day, summarised by your Khumly agent.

    export ERPNEXT_URL=https://erp.example.com ERPNEXT_API_KEY=… ERPNEXT_API_SECRET=… KHUMLY_API_KEY=khk_…
    python summary.py                                  # today
    python summary.py --date 2026-12-14 --items        # another day, with line items
    python summary.py --comment-doctype Company --comment-name "My Company"   # also post it as a Comment
"""

from __future__ import annotations

import argparse
import datetime as dt
import html
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from typing import Any, Dict, List

from khumly import Khumly, KhumlyError


def need(name: str) -> str:
    value = os.environ.get(name)
    if not value:
        sys.exit(f"Set {name} (see README.md)")
    return value


def erp(method: str, path: str, query: Dict[str, Any] | None = None, body: Any = None) -> Any:
    """One Frappe REST call (/api/resource/…), token auth. Returns the `data` field."""
    url = need("ERPNEXT_URL").rstrip("/") + urllib.parse.quote(path, safe="/%")  # "Sales Invoice" has a space
    if query:
        url += "?" + urllib.parse.urlencode({k: v if isinstance(v, str) else json.dumps(v) for k, v in query.items()})
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method, headers={"Authorization": f"token {need('ERPNEXT_API_KEY')}:{need('ERPNEXT_API_SECRET')}", "Accept": "application/json", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=60) as res:
            return json.loads(res.read().decode("utf-8")).get("data")
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", "replace")[:300]
        sys.exit(f"ERPNext {e.code} on {path}: {detail}")


def top(rows: List[Dict[str, Any]], key: str, value: str, n: int = 10) -> List[Dict[str, Any]]:
    sums: Dict[str, List[float]] = defaultdict(lambda: [0.0, 0])
    for r in rows:
        s = sums[str(r.get(key) or "—")]
        s[0] += float(r.get(value) or 0)
        s[1] += 1
    ranked = sorted(sums.items(), key=lambda kv: kv[1][0], reverse=True)[:n]
    return [{"name": k, "total": round(v[0], 2), "count": int(v[1])} for k, v in ranked]


def main() -> None:
    for stream in (sys.stdout, sys.stderr):  # a Windows console code page cannot show every character
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(errors="replace")
    p = argparse.ArgumentParser(description="ERPNext Sales Invoices -> Khumly agent summary")
    p.add_argument("--date", default=dt.date.today().isoformat(), help="posting date, YYYY-MM-DD (default: today)")
    p.add_argument("--items", action="store_true", help="also read the line items of up to 50 invoices")
    p.add_argument("--language", default=os.environ.get("REPORT_LANGUAGE", "English"))
    p.add_argument("--comment-doctype", help="post the summary as a Comment on this doctype…")
    p.add_argument("--comment-name", help="…and this document name")
    p.add_argument("--dry-run", action="store_true", help="print the data, call no agent")
    a = p.parse_args()

    invoices = erp(
        "GET",
        "/api/resource/Sales Invoice",
        {
            "fields": ["name", "customer", "customer_group", "territory", "grand_total", "outstanding_amount", "currency", "status", "is_return"],
            "filters": [["posting_date", "=", a.date], ["docstatus", "=", 1]],
            "order_by": "grand_total desc",
            "limit_page_length": 1000,
        },
    ) or []

    items: List[Dict[str, Any]] = []
    if a.items:
        for inv in invoices[:50]:
            doc = erp("GET", "/api/resource/Sales Invoice/" + urllib.parse.quote(inv["name"], safe=""))
            items += [{"item": i.get("item_name") or i.get("item_code"), "qty": i.get("qty"), "amount": i.get("amount")} for i in doc.get("items", [])]

    sales = [i for i in invoices if not i.get("is_return")]
    returns = [i for i in invoices if i.get("is_return")]
    data = {
        "date": a.date,
        "currency": invoices[0]["currency"] if invoices else "",
        "invoices": len(sales),
        "returns": len(returns),
        "total": round(sum(float(i["grand_total"]) for i in sales), 2),
        "returns_total": round(sum(float(i["grand_total"]) for i in returns), 2),
        "outstanding": round(sum(float(i["outstanding_amount"]) for i in invoices), 2),
        "by_status": top(invoices, "status", "grand_total"),
        "top_customers": top(sales, "customer", "grand_total"),
        "by_customer_group": top(sales, "customer_group", "grand_total"),
        "by_territory": top(sales, "territory", "grand_total"),
        "top_items": top(items, "item", "amount", 15) if items else None,
        "largest": [{"invoice": i["name"], "customer": i["customer"], "total": i["grand_total"], "status": i["status"]} for i in sales[:10]],
    }

    if a.dry_run:
        print(json.dumps(data, ensure_ascii=False, indent=2))
        return
    if not invoices:
        print(f"No submitted Sales Invoices on {a.date}.")
        return

    prompt = "\n".join(
        [
            f"You are the finance assistant of this company. Below are the submitted ERPNext Sales Invoices of {a.date}, already summed up.",
            f"Write a short summary in {a.language}: 1) sales and returns, 2) the customers and groups that drove them,",
            "3) money still to collect and who owes the most, 4) anything that needs attention today.",
            "Bullet points, plain words. Use only the numbers in the data.",
            "",
            "Data (JSON):",
            json.dumps(data, ensure_ascii=False),
        ]
    )

    client = Khumly()  # KHUMLY_API_KEY
    try:
        r = client.run(prompt, title=f"ERPNext invoices {a.date}", timeout=300)
    except KhumlyError as e:
        sys.exit(f"Khumly {e.status} {e.code}: {e.message}")
    if r.state != "done":
        sys.exit(f"the agent failed: {r.error}")
    print(r.output_text)

    if a.comment_doctype and a.comment_name:
        content = "<p><b>Khumly summary of " + html.escape(a.date) + "</b></p>" + "<br>".join(html.escape(line) for line in r.output_text.splitlines())
        erp(
            "POST",
            "/api/resource/Comment",
            body={"comment_type": "Comment", "reference_doctype": a.comment_doctype, "reference_name": a.comment_name, "content": content},
        )
        print(f"\n(posted as a Comment on {a.comment_doctype} {a.comment_name})", file=sys.stderr)


if __name__ == "__main__":
    main()
