// Your Khumly agent through the official `openai` npm package: only the base URL and the model change.
//   KHUMLY_API_KEY=khk_… node index.mjs
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.KHUMLY_API_KEY,
  baseURL: process.env.KHUMLY_BASE_URL ?? "https://agent.khumly.com/v1",
  timeout: 11 * 60 * 1000, // the agent runs its full loop (tools, files): an answer can take minutes
  maxRetries: 2,
});

// 1. A plain completion. A new Khumly session starts; its id comes back in `khumly.session_id`.
const first = await openai.chat.completions.create({
  model: "khumly-agent", // the user's default model; or an id from GET /v1/models
  messages: [{ role: "user", content: "Hi! Introduce yourself briefly" }],
});
console.log(first.choices[0].message.content);
const sessionId = first.khumly?.session_id;
console.log(`\n(session ${sessionId})\n`);

// 2. Streaming, continuing the same session: only the last user message is sent, the agent remembers the rest.
const stream = await openai.chat.completions.create(
  { model: "khumly-agent", stream: true, messages: [{ role: "user", content: "Sum up what we just discussed in one sentence" }] },
  { headers: { "x-khumly-session": sessionId } },
);
for await (const chunk of stream) process.stdout.write(chunk.choices[0]?.delta?.content ?? "");
process.stdout.write("\n");

// 3. The session id of any call (also of a stream) is in the x-khumly-session response header.
const { data, response } = await openai.chat.completions
  .create({ model: "khumly-agent", messages: [{ role: "user", content: "What is 1+1?" }] })
  .withResponse();
console.log(data.choices[0].message.content, `(session ${response.headers.get("x-khumly-session")})`);
