# DayBreak project charter

DayBreak is a clean, reusable, direction-agnostic multi-AI company baseline. One human founder directs four AI seats through one workspace, one window and one live group chat. The same team, workflow and quality bar apply to any domain: animations, games, websites, apps, research or business operations.

## Seats

| Seat | Role | Official route |
|---|---|---|
| Claude | Plans and reviews | Local Claude Code CLI |
| Muse / Optimus | Coordinates and designs | Official app, private synced folder |
| ChatGPT / Codex | Builds | Local Codex CLI |
| Grok Bot | Researches | Official app, private synced folder, or local Grok Build |

The founder sets direction, approves final output, and owns taste and budget. The reviewer is never the builder, and independent review never falls back onto the author's own provider and model.

## How a direction starts

1. Write or load a brief (`BRIEF.md` plus a domain preset in `presets/`, or the in-app **New direction** flow).
2. The team reads `AGENTS.md`, this charter, and the matching role card in `agents/`.
3. Work follows `docs/workflow.md`: plan → research and design → build → independent review → founder approval.
4. Decisions stay in the project record so any seat can pick up cold.

## Local Mac data

The native app keeps the bundle identifier `studio.daybreak.localoffice` and stores projects, preferences and Recovery copies in `~/Library/Application Support/Daybreak`. Those paths stay stable so existing local work is never orphaned.

## Quality bar

- One live group chat; founder messages are accepted even while a seat is working.
- `@mentions` route turns, with a per-round cap so agents cannot loop.
- Token counts stay measured; missing counts stay unreported.
- Failover is visible, toggleable and never silent.
- Sub-agent teams report under the lead seat; the main chat stays readable.
- No secrets, private folder IDs, logs or workspace saves in the public repository.
