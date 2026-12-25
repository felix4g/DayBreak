#!/bin/bash
# Runs the real native bridge against stand-in agents in a throwaway home.
# No provider account, sign-in or credit is used.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build
HOME_DIR="$(cd "$(mktemp -d)" && pwd -P)"
trap 'rm -rf "$HOME_DIR"' EXIT
mkdir -p "$HOME_DIR/.local/bin" "$HOME_DIR/Shop" "$HOME_DIR/Documents" "$HOME_DIR/.secret" "$HOME_DIR/Library/Notes" "$HOME_DIR/Library/CloudStorage/Drive/Shop" "$HOME_DIR/Tasks/Grok"
cat > "$HOME_DIR/.local/bin/claude" <<'S'
#!/bin/bash
[ "${1:-}" = auth ] && exit 0
cat >/dev/null
printf '%s\n' "$(pwd -P)" "$@" > "$HOME/claude.args"
soon=$(($(date +%s) + 3600))
if [ -f "$HOME/claude.full" ]; then
  echo '{"type":"rate_limit_event","rate_limit_info":{"status":"rejected","resetsAt":'$soon',"unifiedWindows":{"five_hour":{"utilization":1,"resetsAt":'$soon'}}}}'
  echo '{"type":"result","is_error":true,"result":"You'"'"'ve hit your session limit"}'
  exit 1
fi
echo '{"type":"system","subtype":"init"}'
echo '{"type":"rate_limit_event","rate_limit_info":{"status":"allowed","resetsAt":'$soon',"unifiedWindows":{"five_hour":{"utilization":0.15,"resetsAt":'$soon'},"seven_day":{"utilization":0.03,"resetsAt":1000}}}}'
[ -f from-codex.txt ] && seen=yes || seen=no
echo "claude" > from-claude.txt
printf '{"type":"result","is_error":false,"result":"claude saw codex: %s","usage":{"input_tokens":1,"output_tokens":1}}\n' "$seen"
S
cat > "$HOME_DIR/.local/bin/codex" <<'S'
#!/bin/bash
[ "${1:-}" = login ] && exit 0
soon=$(($(date +%s) + 3600))
if [ "${1:-}" = app-server ]; then
  # Like the real one, answer only while the input stays open.
  while read -r line; do case "$line" in *rateLimits/read*)
    echo '{"id":1,"result":{}}'
    echo '{"id":2,"result":{"ordinaryUsageAllowed":null,"rateLimits":{"rateLimitReachedType":null,"primary":{"usedPercent":42,"windowDurationMins":300,"resetsAt":'$soon'},"secondary":{"usedPercent":7,"windowDurationMins":10080,"resetsAt":'$soon'}}}}'
  esac; done
  touch "$HOME/server.closed"; exit 0
fi
cat >/dev/null
printf '%s\n' "$(pwd -P)" "$@" > "$HOME/codex.args"
if [ -f "$HOME/codex.full" ]; then
  echo '{"type":"turn.failed","error":{"message":"You'"'"'ve hit your usage limit. Try again later."}}'; exit 1
fi
[ -f "$HOME/codex.broken" ] && { echo '{"type":"turn.failed","error":{"message":"stream disconnected"}}'; exit 1; }
echo "codex" > from-codex.txt
echo '{"type":"item.completed","item":{"type":"agent_message","text":"codex done"}}'
echo '{"type":"turn.completed","usage":{"input_tokens":1,"output_tokens":1}}'
S
cat > "$HOME_DIR/.local/bin/grok" <<'S'
#!/bin/bash
env >> "$HOME/tools.env"
printf '%s\n' "$(pwd -P)" "$@" > "$HOME/grok.args"
if [ -f "$HOME/grok.out" ]; then
  echo '{"type":"error","message":"Not signed in. To authenticate without a browser, run:\n  grok login --device-code"}'
  echo 'Error: Not signed in.' >&2; exit 1
fi
while [ $# -gt 0 ]; do [ "$1" = --prompt-file ] && prompt="$(cat "$2")"; shift; done
printf '{\n  "text": "grok read: %s",\n  "stopReason": "end_turn",\n  "is_error": false,\n  "usage": {"input_tokens": 1, "output_tokens": 2}\n}\n' "$prompt"
S
cat > "$HOME_DIR/.local/bin/muse" <<'S'
#!/bin/bash
env >> "$HOME/tools.env"
[ "${1:-}" = usage ] && exit 0
while [ $# -gt 0 ]; do [ "$1" = --prompt-file ] && prompt="$(cat "$2")"; shift; done
echo '{"schema_version":1,"payload_type":"run.output.delta","payload":{"kind":"run_output_delta","text":"muse"}}'
echo '{"schema_version":1,"payload_type":"run.usage","payload":{"kind":"run_usage","models":[{"model":"m","input_tokens":5,"cached_tokens":3,"output_tokens":1,"calls":1}]}}'
printf '{"schema_version":1,"payload_type":"run.terminal.completed","payload":{"kind":"run_terminal","terminal":"completed","text":"muse read: %s","reason":null}}\n' "$prompt"
S
export XAI_API_KEY=PAID META_API_KEY=PAID GROK_DEPLOYMENT_KEY=PAID
chmod +x "$HOME_DIR/.local/bin/"*
xcrun clang -fobjc-arc -fblocks -Wall -Wno-undeclared-selector -Wno-unused-function tests/native.m -framework Foundation -framework AppKit -framework WebKit -framework CoreFoundation -lobjc -o build/native-test
HOME="$HOME_DIR" CFFIXED_USER_HOME="$HOME_DIR" build/native-test
