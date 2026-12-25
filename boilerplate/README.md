# Multi-AI Company Boilerplate

A clean, reusable infrastructure baseline for a company run by a team of AI agents, directed by a human founder.

This template is direction-agnostic. It also runs live as the DayBreak app in this repository (one-window groupchat, seat status/usage, routing/failover, approvals) — this folder is the exportable starter; the app is the same baseline with the team connected. Point it at anything a company could do — animations, a game, a website, an app, research, content, a product — by writing one direction brief. The team, workflow, and quality bar stay the same; only the project changes.

## The team
| Agent | Seat | Strengths |
|---|---|---|
| Optimus (Muse) | Chief of staff / producer | Connected to the founder's apps and Mac, memory, media generation, scheduling, publishing, follow-through |
| Grok | Research / ideas | Real-time trends, brainstorming, first drafts, contrarian takes |
| Codex | Engineer | Building software, automation, tools |
| Claude Code | Engineer / reviewer | Building software, code review, infrastructure |
| Founder (human) | Director | Sets direction, approves final output, owns taste and budget |

Authority order (approved by Liang, CEO, 2026-12-25): the founder is above all. Among the AI seats: 1. Claude Code (plans + reviews; gatekeeper) · 2. Optimus/Muse (coordinator/chief of staff) · 3. Codex (builder) · 4. Grok (research/ideas; approves nothing). The reviewer is never the builder.

## Start a new direction (5 minutes)
1. Copy `templates/direction-brief.md` to `projects/<name>/brief.md`.
2. Fill in: what we're making, for whom, what done looks like, budget, deadline.
3. The team reads `AGENTS.md`, the brief, and their role card in `agents/`.
4. Work flows through `docs/workflow.md`: plan → build → review → founder approval → ship.
5. Log decisions in `projects/<name>/decisions.md` so any agent can pick up cold.

## Layout
```
agents/      One role card per AI seat
docs/        Workflow, handoffs, quality bar
templates/   Direction brief, project plan, task, review checklist, handoff
projects/    One folder per project/direction
shared/      Assets, prompts, and references reused across projects
```
