// Slack → your Khumly agent, on a Workers-compatible edge runtime (deployed with wrangler).
//
// Mention the bot in a channel (or DM it): it answers in the thread. One Khumly session per Slack thread, so a thread
// is a conversation. Slack needs an answer within 3 s: the Worker acknowledges at once, posts "thinking…", and edits
// that message with the agent's answer (a one-minute cron finishes answers that take longer).
import { Khumly, KhumlyError, type Event } from "@khumly/agent";

export interface Env {
  KHUMLY_API_KEY: string;
  SLACK_SIGNING_SECRET: string;
  SLACK_BOT_TOKEN: string;
  THREADS: KVNamespace;
  KHUMLY_MODEL?: string;
}

interface SlackEvent {
  type: string;
  subtype?: string;
  bot_id?: string;
  user?: string;
  text?: string;
  channel: string;
  channel_type?: string;
  ts: string;
  thread_ts?: string;
}

interface Pending {
  sessionId: string;
  after: number;
  channel: string;
  ts: string;
}

const WAIT_SECONDS = 25;
const THREAD_TTL = 60 * 60 * 24 * 14;

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    if (req.method !== "POST") return new Response("Khumly Slack bot is running");
    const raw = await req.text();
    if (!(await validSlackRequest(req, raw, env.SLACK_SIGNING_SECRET))) return new Response("bad signature", { status: 401 });
    const body = JSON.parse(raw) as { type: string; challenge?: string; team_id?: string; event_id?: string; event?: SlackEvent };

    if (body.type === "url_verification") return Response.json({ challenge: body.challenge });
    // Slack retries when we were slow; the first delivery is already being handled.
    if (req.headers.get("x-slack-retry-num")) return new Response("ok");

    const ev = body.event;
    if (body.type === "event_callback" && ev && !ev.bot_id && !ev.subtype) {
      const forUs = ev.type === "app_mention" || (ev.type === "message" && ev.channel_type === "im");
      if (forUs) ctx.waitUntil(handle(ev, body.team_id ?? "", env).catch((e) => console.error("event failed:", e instanceof KhumlyError ? `${e.status} ${e.code}` : String(e))));
    }
    return new Response("ok");
  },

  async scheduled(_ctl: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(followUps(env));
  },
};

const khumly = (env: Env) => new Khumly({ apiKey: env.KHUMLY_API_KEY, maxRetries: 1, timeoutMs: (WAIT_SECONDS + 4) * 1000 });

async function handle(ev: SlackEvent, team: string, env: Env): Promise<void> {
  const text = (ev.text ?? "").replace(/<@[A-Z0-9]+>/g, "").trim();
  if (!text) return;
  const thread = ev.thread_ts ?? ev.ts;
  const placeholder = await slack(env, "chat.postMessage", { channel: ev.channel, thread_ts: thread, text: "_thinking…_" });
  const ts = placeholder.ts as string;

  const k = khumly(env);
  const key = `t:${team}:${ev.channel}:${thread}`;
  let sessionId = await env.THREADS.get(key);
  if (!sessionId) {
    sessionId = (await k.sessions.create({ title: `Slack ${ev.channel} ${thread}`, ...(env.KHUMLY_MODEL ? { model: env.KHUMLY_MODEL } : {}) })).id;
    await env.THREADS.put(key, sessionId, { expirationTtl: THREAD_TTL });
  }

  try {
    const r = await k.sessions.send(sessionId, text, { wait: WAIT_SECONDS });
    await slack(env, "chat.update", { channel: ev.channel, ts, text: r.state === "done" ? toMrkdwn(r.outputText || "…") : `:warning: ${r.error ?? "failed"}` });
  } catch (e) {
    if (e instanceof KhumlyError && e.code === "timeout") {
      const p: Pending = { sessionId, after: await turnStart(k, sessionId), channel: ev.channel, ts };
      await env.THREADS.put(`p:${ev.channel}:${ts}`, JSON.stringify(p), { expirationTtl: 3600 });
      await slack(env, "chat.update", { channel: ev.channel, ts, text: "_still working, this message will update_" });
      return;
    }
    await slack(env, "chat.update", { channel: ev.channel, ts, text: ":warning: Khumly is not available right now, please try again." });
    throw e;
  }
}

/** The seq just before the running turn started (see the LINE example for the same idea). */
async function turnStart(k: Khumly, sessionId: string): Promise<number> {
  const s = await k.sessions.get(sessionId);
  const after = s.revision - 300;
  const { events } = await k.sessions.events(sessionId, after >= 0 ? { after, limit: 300 } : { limit: 300 });
  let start = -1;
  for (let i = 0; i < events.length; i++) {
    if (events[i].kind === "turn/start") start = i;
    if (events[i].kind === "turn/end" && start >= 0) start = -1;
  }
  if (start >= 0) return events[start].seq - 1;
  return events.length ? events[events.length - 1].seq : Math.max(0, s.revision - 1);
}

function finishedAnswer(events: Event[]): string | null {
  let answer = "";
  for (const e of events) {
    if (e.kind === "assistant/message") {
      const content = (e.body?.data as { message?: { content?: Array<{ type: string; text?: string }> } })?.message?.content ?? [];
      const t = content.filter((b) => b.type === "text").map((b) => b.text ?? "").join("");
      if (t.trim()) answer = t;
    }
    if (e.kind === "turn/end") return answer || "Done.";
  }
  return null;
}

async function followUps(env: Env): Promise<void> {
  const k = khumly(env);
  const { keys } = await env.THREADS.list({ prefix: "p:" });
  for (const { name } of keys) {
    const raw = await env.THREADS.get(name);
    if (!raw) continue;
    const p = JSON.parse(raw) as Pending;
    try {
      const { events } = await k.sessions.events(p.sessionId, { after: p.after, limit: 1000 });
      const answer = finishedAnswer(events);
      if (answer === null) continue;
      await slack(env, "chat.update", { channel: p.channel, ts: p.ts, text: toMrkdwn(answer) });
      await env.THREADS.delete(name);
    } catch (e) {
      console.error("follow-up failed:", e instanceof KhumlyError ? `${e.status} ${e.code}` : String(e));
    }
  }
}

// ───────────────────────────── Slack ─────────────────────────────

/** X-Slack-Signature = "v0=" + hex(HMAC-SHA256(signing secret, "v0:<timestamp>:<body>")), at most 5 minutes old. */
async function validSlackRequest(req: Request, body: string, secret: string): Promise<boolean> {
  const ts = req.headers.get("x-slack-request-timestamp");
  const sig = req.headers.get("x-slack-signature");
  if (!ts || !sig || !secret) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`v0:${ts}:${body}`)));
  const expected = "v0=" + [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  if (expected.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0;
}

async function slack(env: Env, method: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
  const res = await fetch(`https://slack.com/api/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8", authorization: `Bearer ${env.SLACK_BOT_TOKEN}` },
    body: JSON.stringify(body),
  });
  const out = (await res.json()) as Record<string, unknown>;
  if (!out.ok) throw new Error(`Slack ${method}: ${String(out.error)}`);
  return out;
}

/** The agent writes Markdown; Slack's mrkdwn differs a little. Slack shows at most 40,000 characters. */
function toMrkdwn(md: string): string {
  return md
    .replace(/^#{1,6}\s+(.+)$/gm, "*$1*")
    .replace(/\*\*(.+?)\*\*/g, "*$1*")
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, "<$2|$1>")
    .slice(0, 39000);
}
