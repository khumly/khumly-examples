# Google Sheets: `=KHUMLY(prompt, range)`

A custom function for Google Sheets (Apps Script) that sends a question, and optionally a range as CSV, to your
Khumly agent and puts the answer in the cell.

```text
=KHUMLY("Summarize sales for this week as bullet points", A1:F200)
=KHUMLY("Which product is falling behind? One sentence.", Sales!A:D)
=KHUMLY("Translate into Malay: " & B2)
```

## Setup (3 minutes)

1. Create a key at **my.khumly.com → "API and SDK"**. Give it only the `chat` scope and a name like "Sheets".
2. In the spreadsheet: **Extensions → Apps Script**. Replace `Code.gs` with [Code.gs](Code.gs). In **Project Settings**
   turn on "Show appsscript.json" and paste [appsscript.json](appsscript.json).
3. **Project Settings → Script properties → Add**: `KHUMLY_API_KEY` = your key.
4. Back in the editor, pick `khumlyCheckKey` and press **Run** once. Google asks you to allow "connect to an external
   service" (that is UrlFetchApp); the log then shows which Khumly user the key acts for.
5. Use `=KHUMLY(...)` in any cell.

## Good to know

- **Cached for 6 hours.** Google recalculates custom functions often. Each distinct (prompt, data) is asked once and
  the answer is kept for 6 hours, so a sheet does not spend credits on every recalculation. Change the prompt or the
  data to ask again.
- **30-second limit.** Google stops a custom function after 30 seconds. The function waits up to 22 s; if the agent
  needs longer, the cell shows `⏳ Still working…` and the next recalculation (edit the cell, or reopen the sheet)
  picks up the finished answer from the session.
- **One session per question**, titled "Google Sheets: …", so you can open it on khumly.com/ai and keep talking.
- **Security.** Script properties are readable by everyone who can edit the script. Use a dedicated key with only the
  `chat` scope, set an expiry, and revoke it at my.khumly.com if the sheet is shared with people you do not trust.
  Viewers of the sheet cannot see the key.
- Large ranges cost more and answer slower: point the function at the columns it needs.
