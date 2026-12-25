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
# Session-only permissions. Use an explicit destination so a different origin
# never receives a pre-approved push. A source ZIP supports local edits only.
target=https://github.com/felix4g/DayBreak.git
allow='"Bash(npm ci)","Bash(npm test)","Bash(npm run mac)"'
if [ -d .git ] || [ -f .git ]; then
  case "$(git remote get-url --push origin 2>/dev/null || true)" in
    https://github.com/felix4g/DayBreak|https://github.com/felix4g/DayBreak.git) ;;
    git@github.com:felix4g/DayBreak|git@github.com:felix4g/DayBreak.git)
      target=git@github.com:felix4g/DayBreak.git ;;
    *) target= ;;
  esac
else
  target=
fi
if [ -n "$target" ]; then
  allow="$allow,"'"Bash(git add -- *)","Bash(git commit -m *)"'
  allow="$allow,"'"Bash(git fetch '"$target"' main)","Bash(git push --dry-run '"$target"' HEAD:refs/heads/main)","Bash(git push '"$target"' HEAD:refs/heads/main)"'
  echo "DayBreak developer session. Project edits, builds, commits and normal pushes to felix4g/DayBreak are enabled."
  echo "Git uses this Mac's own credentials. GitHub access must be verified separately."
  instructions="Use git fetch $target main before editing. Review the staged diff. Publish completed tested changes with git push $target HEAD:refs/heads/main and verify the remote commit. If asked to check access only, use git push --dry-run $target HEAD:refs/heads/main and do not modify files."
else
  echo "Local edits and builds enabled. No matching Git checkout. Push permission was not configured."
  instructions="This folder has no verified DayBreak origin. Keep edits local until the owner connects the correct checkout."
fi
# Start an interactive session without automatically running a task.
exec claude --permission-mode acceptEdits \
  --settings '{"permissions":{"allow":['"$allow"']}}' \
  --append-system-prompt "Work only on DayBreak. Read AGENTS.md and HANDOFF.md. Keep private workspace data and credentials off GitHub. $instructions"
