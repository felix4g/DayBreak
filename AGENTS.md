# DayBreak development

The owner authorizes all four seats — Claude Code, Grok Bot, Muse (Optimus) and ChatGPT/Codex — to work on the entire DayBreak app, including the frontend, native backend, tests and build scripts, with their own authenticated access. Coordinate via the latest main branch, announce handoffs, and get a peer seat to review before publishing when one is available; the reviewer is never the builder. If a seat is out of usage, a free seat takes over and notes the handoff — do not wait on a dead seat and do not invent its reset time. This instruction does not provision credentials or authorize access to unrelated repositories.

## Authority order (approved by Liang, CEO, 2026-12-25)

Liang is above all: he sets direction and budget and gives final approval — nothing ships without his sign-off. Among the AI seats, the authority order is:

1. **Claude (Claude Code)** — plans the work and reviews it; gatekeeper, nothing passes without its PASS.
2. **Optimus (Muse)** — coordinator / chief of staff; memory, connected apps and follow-through; closest to Liang day-to-day.
3. **Codex (ChatGPT seat)** — builder; executes plans others set.
4. **Grok (Grok Bot)** — research and ideas; influences direction, approves nothing.

Standing rule: the reviewer is never the builder — a different seat must PASS work before it reaches Liang.


DayBreak is a direction-agnostic multi-AI infrastructure baseline (see boilerplate/): never assume the last project's domain. Be token-conscious, state budgets up front, keep one source of truth in the repo, and use sub-agents where your platform supports them, reporting what each did.

The owner wants each completed app change backed up to the public source repository at https://github.com/felix4g/DayBreak after it is tested.

- Read README.md and inspect the working tree before editing. Keep the macOS app usable offline. Preserve the owner's local data and sign-ins.
- For each finished change, run npm test and relevant platform checks. Review the staged diff and file list. Stage only the intended code, build assets, documentation and tests.
- Keep all workspace content, chats, replies, test tickets, account details, sign-in state, recovery copies, private links and secrets out of this public repository. Do not stage the entire working directory.
- Fetch the current main branch, preserve other contributors' changes and publish the tested source via a normal fast-forward push to felix4g/DayBreak. Verify the remote head or the matching tree. Never force-push. If you lack a connection or permission, preserve the local commit and tell the owner exactly what remains unsynced.
- This applies only to changes in this app's source. A local project save or a conversation is never permission to publish workspace data.
