#!/usr/bin/env bash
# Khumly Agent API quickstart with curl: run, send + stream, upload an image then ask about it.
# Needs: curl, jq, and KHUMLY_API_KEY (my.khumly.com → "API and SDK").
# Usage: ./quickstart.sh [image.jpg]
set -euo pipefail

: "${KHUMLY_API_KEY:?set KHUMLY_API_KEY first (my.khumly.com → API and SDK)}"
BASE="${KHUMLY_BASE_URL:-https://agent.khumly.com/v1}"
AUTH="Authorization: Bearer ${KHUMLY_API_KEY}"
JSON="Content-Type: application/json"
IMAGE="${1:-}"

step() { printf '\n\033[1m== %s\033[0m\n' "$*"; }

step "1. Who am I (the key, its scopes, the agent's state)"
curl -sS --fail-with-body "$BASE/me" -H "$AUTH" | jq '{user_id, key, brain, models: [.models[].id]}'

step "2. Run: one request, one answer"
curl -sS --fail-with-body "$BASE/run" -H "$AUTH" -H "$JSON" --max-time 200 \
  -d '{"input": "Hi! Introduce yourself in two lines", "title": "curl quickstart"}' |
  jq -r '"state: \(.state)\nsession: \(.session_id)\n\n\(.output_text)"'

step "3. A session, then send a message and stream the turn"
SESSION=$(curl -sS --fail-with-body "$BASE/sessions" -H "$AUTH" -H "$JSON" -d '{"title": "curl stream"}' | jq -r .session.id)
echo "session: $SESSION"
# -N: no buffering, so events print as they come. The stream ends after the `done` event.
curl -sS -N --fail-with-body "$BASE/sessions/$SESSION/messages" -H "$AUTH" -H "$JSON" -H "Accept: text/event-stream" \
  -d '{"content": "Count from 1 to 5, then say done", "stream": true}'

if [ -z "$IMAGE" ]; then
  step "4. (skipped) pass an image to upload it and ask about it: ./quickstart.sh receipt.jpg"
  exit 0
fi

step "4. Upload an image, then ask about it in the same session"
case "$(printf %s "$IMAGE" | tr "[:upper:]" "[:lower:]")" in
  *.png) MIME=image/png ;;
  *.webp) MIME=image/webp ;;
  *.gif) MIME=image/gif ;;
  *) MIME=image/jpeg ;;
esac
UPLOAD=$(curl -sS --fail-with-body "$BASE/uploads" -H "$AUTH" -H "Content-Type: $MIME" --data-binary "@$IMAGE")
echo "$UPLOAD" | jq .
R2_KEY=$(echo "$UPLOAD" | jq -r .r2_key)
jq -n --arg s "$SESSION" --arg k "$R2_KEY" --arg m "$MIME" \
  '{session_id: $s, timeout: 180, input: [{type: "text", text: "What is in this picture? Keep it short"}, {type: "image", r2_key: $k, mime: $m}]}' |
  curl -sS --fail-with-body "$BASE/run" -H "$AUTH" -H "$JSON" --max-time 220 -d @- | jq -r .output_text
