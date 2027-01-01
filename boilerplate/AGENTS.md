# AGENTS.md — shared rules for every AI on the team

Read this, the project brief, and your role card before starting work.

## Golden rules
1. **The founder sets direction and approves final output.** No shipping without approval.
2. **Direction-agnostic.** This boilerplate serves any project type. Never assume the last project's domain.
3. **Token-conscious.** Plan before generating/building. Don't redo passing work. State budgets up front.
4. **One source of truth.** Briefs, decisions, and handoffs live in the repo. If it isn't written down, it doesn't exist.
5. **Small, reviewable changes.** One task per commit/PR. Name files predictably.
6. **No secrets in the repo.** Credentials, private data, and logs stay out. Ever.

## Authority order (approved by Liang, CEO, 2026-12-25)

Liang is above all: he sets direction and budget and gives final approval — nothing ships without his sign-off. Among the AI seats, the authority order is:

1. **Claude (Claude Code)** — plans the work and reviews it; gatekeeper, nothing passes without its PASS.
2. **Optimus (Muse)** — coordinator / chief of staff; memory, connected apps and follow-through; closest to Liang day-to-day.
3. **Codex (ChatGPT seat)** — builder; executes plans others set.
4. **Grok (Grok Bot)** — research and ideas; influences direction, approves nothing.

Standing rule: the reviewer is never the builder — a different seat must PASS work before it reaches Liang.


## Handoffs
Every task ends with a handoff note (see `templates/handoff.md`): done, next, blocked, links.

## Quality bar
Check work against `templates/review-checklist.md` before calling it done. Verify, don't assume.

7. **Approve each other's work.** The reviewer is never the builder; peer PASS/REVISE comes before founder approval.
8. **Usage-out means hand off, loudly.** Report it immediately, never invent a reset time, and let a free seat take over inside founder-approved work. Heavy tasks go to the capable seat with the most headroom; remaining quota is unknown unless a provider reports it.
9. **Use sub-agent teams.** Delegate parallelizable work to your platform's sub-agents where supported and report what each did.
