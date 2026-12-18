# LINE Official Account bridge (edge worker)

A small edge worker (Workers runtime, deployed with `wrangler`) that receives the LINE Messaging API webhook and answers with your Khumly agent.

- **Signature checked** (`X-Line-Signature`, HMAC-SHA256 of the body with the channel secret) before anything else.
- **One Khumly session per LINE user**, kept in KV for 30 days, so the agent remembers the conversation. Typing
  `start over` or `/new` starts over.
- **Text and photos.** A photo is fetched from LINE, uploaded to Khumly and sent as an image block, so customers can
  send a receipt, a product or a price list.
- **Fast and slow answers.** The Worker answers LINE at once and waits up to 25 s for the agent, then replies with the
  reply token (free). A longer task gets "Working on it…", and a one-minute cron pushes the answer when the turn
  ends. LINE's typing animation shows while it works.
- Redelivered webhook events are handled once.

## Setup

1. **LINE Developers console**: create a Messaging API channel for your OA. Copy the **Channel secret** and issue a
   **Channel access token (long-lived)**. In the OA manager turn off auto-reply messages and turn webhooks on.
2. **Khumly**: create a key at **my.khumly.com → "API and SDK"** with scopes `chat` and `files` (files for photos).
3. **Deploy**:

```sh
npm install
npx wrangler kv namespace create SESSIONS        # paste the id into wrangler.toml
npx wrangler secret put KHUMLY_API_KEY
npx wrangler secret put LINE_CHANNEL_SECRET
npx wrangler secret put LINE_CHANNEL_ACCESS_TOKEN
npx wrangler deploy
```

4. In the LINE console set the **Webhook URL** to the URL that `wrangler deploy` printed (with a trailing `/`) and press
   **Verify**.

## Notes

- Tell the agent how to behave with your shop's facts in its instructions on khumly.com (or start each session with
  a system-style first message): opening hours, prices, delivery areas, what it must never promise.
- Push messages count against your LINE plan's monthly quota; replies do not. Most answers arrive in time for a reply.
- Every answer spends the Khumly account's credits, as on khumly.com/ai.
- The agent may ask for approval before some actions; those questions wait at `GET /v1/approvals` (answer them on
  khumly.com/ai or through the API).
