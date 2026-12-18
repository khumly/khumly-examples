# curl / PowerShell quickstart

The raw HTTP API in four steps, with nothing to install but curl (and `jq`) or PowerShell.

1. `GET /v1/me`: which user and scopes the key has, and whether the agent is awake.
2. `POST /v1/run`: one request, one answer.
3. `POST /v1/sessions` then `POST /v1/sessions/:id/messages` with `"stream": true`: the turn as server-sent events.
4. `POST /v1/uploads` then `POST /v1/run` with an image block: ask about a picture.

## Run

Create a key at **my.khumly.com → "API and SDK"** first.

```sh
export KHUMLY_API_KEY="khk_…"
./quickstart.sh                 # steps 1–3
./quickstart.sh receipt.jpg     # and step 4 with your image
```

```powershell
$env:KHUMLY_API_KEY = "khk_…"
.\quickstart.ps1
.\quickstart.ps1 -Image .\receipt.jpg
```

The PowerShell script uses .NET's `HttpClient` so non-English text stays correct on Windows PowerShell 5.1, and reads the
stream line by line.

## The calls, by hand

```sh
curl https://agent.khumly.com/v1/run \
  -H "Authorization: Bearer $KHUMLY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"input": "Summarize sales for today"}'
```

```json
{ "session_id": "…", "message_id": "…", "state": "done", "output_text": "…" }
```

Streaming prints events like these, then ends after `done`:

```text
event: message
data: {"session_id":"…","message_id":"…","state":"queued"}

event: text
data: {"session_id":"…","text":"1 2 3 4 5, done!","turn":1,"step":1}

event: done
data: {"session_id":"…","message_id":"…","state":"done","output_text":"1 2 3 4 5, done!"}
```

Errors are always `{"error": {"code": "…", "message": "…"}}` with the HTTP status. On `429` wait `retry-after`
seconds; on `503 agent_unavailable` try again in a few seconds.

Keep the key out of shell history on shared machines (`read -s KHUMLY_API_KEY; export KHUMLY_API_KEY`).
