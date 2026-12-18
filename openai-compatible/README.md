# OpenAI-compatible: `openai` SDKs, n8n, LangChain

`POST /v1/chat/completions` speaks OpenAI's Chat Completions format, so the official `openai` libraries and every tool
built on them work with your Khumly agent. Three settings change:

| Setting | Value |
|---|---|
| Base URL | `https://agent.khumly.com/v1` |
| API key | your Khumly key (`khk_…`, my.khumly.com → "API and SDK") |
| Model | `khumly-agent` (the account's default model) or a model id from `GET /v1/models` |

Behind it is the whole agent, not a bare model: it runs its full loop (tools, files, plugins) before it answers, so
**set a long timeout** (10+ minutes) in your client.

## Node (`openai` npm)

```sh
cd node && npm install && KHUMLY_API_KEY=khk_… node index.mjs
```

```js
import OpenAI from "openai";
const openai = new OpenAI({ apiKey: process.env.KHUMLY_API_KEY, baseURL: "https://agent.khumly.com/v1", timeout: 660_000 });
const c = await openai.chat.completions.create({ model: "khumly-agent", messages: [{ role: "user", content: "Hello" }] });
```

## Python (`openai` pip)

```sh
cd python && pip install -r requirements.txt && KHUMLY_API_KEY=khk_… python main.py
```

```python
from openai import OpenAI
client = OpenAI(api_key=os.environ["KHUMLY_API_KEY"], base_url="https://agent.khumly.com/v1", timeout=660)
c = client.chat.completions.create(model="khumly-agent", messages=[{"role": "user", "content": "Hello"}])
```

## Sessions: the agent's memory

- **Without a session**, each call starts a new Khumly session. A single user message is sent as is; a longer
  `messages` history is sent as one message that quotes the earlier turns.
- **With a session**, send only the new user message: header `x-khumly-session: <id>` (or `metadata.session_id` in the
  body). The agent remembers the conversation itself, files and tool results included.
- The id of the session a call used comes back in the `x-khumly-session` response header and in `khumly.session_id`
  of the body. Both examples show how to read it.

Approvals the agent asks for during an OpenAI-style call are answered "rejected" after 60 s unless you answer them
through `GET /v1/approvals` / `POST /v1/approvals/:id`. For flows that need approvals, use the native API
(`/v1/sessions/:id/messages` with `stream: true`) where they arrive as `approval` events.

## n8n

1. **Credentials → New → OpenAI**: API Key = your Khumly key, **Base URL** = `https://agent.khumly.com/v1`.
2. In an **OpenAI Chat Model** (AI Agent / Basic LLM Chain) or **OpenAI → Message a model** node pick that credential
   and set the model **by ID** to `khumly-agent`.
3. Raise the node's timeout (Options → Timeout) to several minutes.
4. To keep one conversation per customer, add the header `x-khumly-session` (HTTP Request node) or keep the session id
   from the first answer's `khumly.session_id` and pass it as `metadata.session_id`.

Or skip the OpenAI node and call `POST https://agent.khumly.com/v1/run` with an **HTTP Request** node (header
`Authorization: Bearer {{$credentials…}}`, JSON body `{"input": "…"}`): one request, one `output_text`.

## LangChain

JavaScript:

```js
import { ChatOpenAI } from "@langchain/openai";
const llm = new ChatOpenAI({
  model: "khumly-agent",
  apiKey: process.env.KHUMLY_API_KEY,
  configuration: { baseURL: "https://agent.khumly.com/v1" },
  timeout: 660_000,
});
const answer = await llm.invoke("Summarize sales for today");
```

Python:

```python
from langchain_openai import ChatOpenAI
llm = ChatOpenAI(model="khumly-agent", api_key=os.environ["KHUMLY_API_KEY"], base_url="https://agent.khumly.com/v1", timeout=660)
print(llm.invoke("Summarize sales for today").content)
```

The Khumly agent already has its own tools; use it as the "model" of a chain, not as a function-calling model for
LangChain tools. OpenAI parameters the agent has no use for (temperature, tools, max_tokens…) do not change how it
works; token counts in `usage` are 0 (credits are counted on the Khumly account).
