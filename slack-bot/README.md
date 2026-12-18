# Slack bot (edge worker)

Mention the bot in a channel (`@Khumly summarize sales for yesterday`) or send it a direct message: it answers in the thread,
with the whole agent behind it (tools, files, plugins).

- **Verified requests**: `X-Slack-Signature` (HMAC-SHA256 with the signing secret) and a timestamp no older than
  5 minutes, checked before anything else.
- **Within Slack's 3 seconds**: the Worker acknowledges at once, posts "thinking…" in the thread, then edits that
  message with the answer. Answers that take longer than 25 s are finished by a one-minute cron.
- **One Khumly session per thread** (KV, 14 days), so a thread is a conversation. A new thread is a fresh start.
- Slack's retries are ignored (the first delivery is already being handled), bot messages too.

## Setup

1. **api.slack.com/apps → Create New App** (from scratch).
   - **OAuth & Permissions → Bot Token Scopes**: `app_mentions:read`, `chat:write`, `im:history`.
   - **App Home**: allow users to send messages in the Messages tab.
   - Install it to the workspace; copy the **Bot User OAuth Token** (`xoxb-…`) and, under **Basic Information**, the
     **Signing Secret**.
2. **Khumly**: create a key at **my.khumly.com → "API and SDK"** (scope `chat`).
3. **Deploy**:

```sh
npm install
npx wrangler kv namespace create THREADS        # paste the id into wrangler.toml
npx wrangler secret put KHUMLY_API_KEY
npx wrangler secret put SLACK_SIGNING_SECRET
npx wrangler secret put SLACK_BOT_TOKEN
npx wrangler deploy
```

4. **Event Subscriptions**: turn on, Request URL the URL that `wrangler deploy` printed (with a trailing `/`) (Slack
   verifies it), and subscribe to the bot events `app_mention` and `message.im`. Reinstall the app if Slack asks.

## Notes

- Everyone who can talk to the bot uses the agent (and the credits) of the Khumly account that owns the key. Put the
  bot only in channels whose members may do that.
- The agent's Markdown is turned into Slack mrkdwn (bold, headings, links).
- Questions the agent asks before risky actions wait at `GET /v1/approvals`: answer them on khumly.com/ai.
