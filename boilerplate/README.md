# Multi-AI Company Boilerplate

The live, reusable baseline is the DayBreak repository itself. This folder is a portable copy of the same company template for export. Point it at any domain — animations, a game, a website, an app, research, a product — by writing one direction brief. See the root [BRIEF.md](../BRIEF.md), [presets/](../presets/README.md) and the DayBreak app workflow.

## The team
| Agent | Seat | Strengths |
|---|---|---|
| Claude | Director and reviewer | Plans the work, assigns deliverables, independently reviews finished output |
| Grok Bot | Research analyst | Audience, alternatives, evidence, risks, sourced findings |
| Muse | Creative director | Visual direction, layout, voice, user experience |
| ChatGPT / Codex | Engineer | Builds software, games, websites, automation and tools |
| Founder (human) | Director of record | Sets direction, approves final output, owns taste and budget |

Authority order (approved by Liang, CEO, 2026-12-25): the founder is above all. Among the AI seats: 1. Claude Code (plans + reviews; gatekeeper) · 2. Optimus/Muse (coordinator/chief of staff) · 3. Codex (builder) · 4. Grok (research/ideas; approves nothing). The reviewer is never the builder.

## Start a new direction (5 minutes)
1. Copy `templates/direction-brief.md` to `projects/<name>/brief.md`, or load a root preset.
2. Fill in: what we're making, for whom, what done looks like, budget, deadline.
3. The team reads `AGENTS.md`, the brief, and their role card in `agents/`.
4. Work flows through `docs/workflow.md`: plan → research and design → build → independent review → founder approval → ship.
5. Log decisions in `projects/<name>/decisions.md` so any agent can pick up cold.

## Layout
```
agents/      One role card per AI seat
docs/        Workflow, handoffs, quality bar
templates/   Direction brief, project plan, task, review checklist, handoff
projects/    One folder per project/direction
shared/      Assets, prompts, and references reused across projects
```
