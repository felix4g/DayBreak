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
cat >/dev/null
printf '%s\n' "$(pwd -P)" "$@" > "$HOME/claude.args"
[ -f from-codex.txt ] && seen=yes || seen=no
echo "claude" > from-claude.txt
printf '{"type":"result","is_error":false,"result":"claude saw codex: %s","usage":{"input_tokens":1,"output_tokens":1}}\n' "$seen"
S
cat > "$HOME_DIR/.local/bin/codex" <<'S'
#!/bin/bash
cat >/dev/null
printf '%s\n' "$(pwd -P)" "$@" > "$HOME/codex.args"
echo "codex" > from-codex.txt
echo '{"type":"item.completed","item":{"type":"agent_message","text":"codex done"}}'
echo '{"type":"turn.completed","usage":{"input_tokens":1,"output_tokens":1}}'
S
chmod +x "$HOME_DIR/.local/bin/"*
xcrun clang -fobjc-arc -fblocks -Wall -Wno-undeclared-selector -Wno-unused-function tests/native.m -framework Foundation -framework AppKit -framework WebKit -framework CoreFoundation -lobjc -o build/native-test
HOME="$HOME_DIR" CFFIXED_USER_HOME="$HOME_DIR" build/native-test
