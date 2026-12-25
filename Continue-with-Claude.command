#!/bin/bash
set -eu
cd -P "$(dirname "$0")" || exit 1
if [ ! -f HANDOFF.md ] || [ ! -f macos/Daybreak.m ]; then
  echo "Extract the complete DayBreak folder first, then open this file inside it."
  exit 1
fi
export PATH="$HOME/.local/bin:$HOME/.volta/bin:$HOME/.npm-global/bin:$HOME/.bun/bin:$HOME/.asdf/shims:/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v claude >/dev/null 2>&1; then
  for version in "$HOME"/.nvm/versions/node/v*/bin; do
    if [ -x "$version/claude" ]; then export PATH="$version:$PATH"; break; fi
  done
fi
if ! command -v claude >/dev/null 2>&1; then
  echo "Claude Code was not found. Open this folder in Claude Code and ask it to follow HANDOFF.md."
  /usr/bin/open -R "$PWD/HANDOFF.md"
  exit 1
fi
# Use the local Claude account. Keep API credentials out of the launched process.
unset OPENAI_API_KEY CODEX_API_KEY XAI_API_KEY MODEL_API_KEY ANTHROPIC_API_KEY ANTHROPIC_AUTH_TOKEN
printf 'Opening Claude Code in %s\n' "$PWD"
exec claude "Read HANDOFF.md and README.md in this folder. Take over DayBreak development here. Continue the existing Mac application, implement the requested changes, and test them. Use this Mac's own official login flows. Be precise about anything that remains unconnected. Keep credentials, personal data and sync folders out of GitHub."
