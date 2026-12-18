"""Your Khumly agent through the official `openai` Python package: only the base URL and the model change.

    pip install openai
    KHUMLY_API_KEY=khk_… python main.py
"""

import os

from openai import OpenAI

client = OpenAI(
    api_key=os.environ["KHUMLY_API_KEY"],
    base_url=os.environ.get("KHUMLY_BASE_URL", "https://agent.khumly.com/v1"),
    timeout=660,  # the agent runs its full loop (tools, files): an answer can take minutes
    max_retries=2,
)

# 1. A plain completion. A new Khumly session starts; its id comes back in the extra `khumly` field.
first = client.chat.completions.create(
    model="khumly-agent",  # the user's default model; or an id from GET /v1/models
    messages=[{"role": "user", "content": "Hi! Introduce yourself briefly"}],
)
print(first.choices[0].message.content)
session_id = (getattr(first, "khumly", None) or {}).get("session_id")
print(f"\n(session {session_id})\n")

# 2. Streaming, continuing the same session: only the last user message is sent, the agent remembers the rest.
stream = client.chat.completions.create(
    model="khumly-agent",
    messages=[{"role": "user", "content": "Sum up what we just discussed in one sentence"}],
    stream=True,
    extra_headers={"x-khumly-session": session_id} if session_id else None,
)
for chunk in stream:
    if chunk.choices and chunk.choices[0].delta.content:
        print(chunk.choices[0].delta.content, end="", flush=True)
print()

# 3. The session id of any call is also in the x-khumly-session response header.
raw = client.chat.completions.with_raw_response.create(model="khumly-agent", messages=[{"role": "user", "content": "What is 1+1?"}])
print(raw.parse().choices[0].message.content, f"(session {raw.headers.get('x-khumly-session')})")
