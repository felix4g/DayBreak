# Token sync — what DayBreak can and cannot know

Status: draft audit, 2026-12-25. Based only on this repo at main `01b3bab`
(`ui/routing.js`, `ui/activity.js`, `ui/app.js`, `macos/Capacity.h`,
`README.md`, `SYNC.md`, `HANDOFF.md`) plus the unmerged PR #3
(`codex/live-token-usage`, `3f82a061`) where marked. Live provider behaviour
on the owner's Mac was **not** verified here; anything depending on a real
Claude/Codex/Grok/Muse account is marked *unverified*.

## The one rule

Never fabricate remaining quota. DayBreak shows three different things and
must never blur them:

1. **Plan % left** — only when the provider itself reports it.
2. **Measured tokens used** — a local ledger of counts providers reported
   for replies DayBreak itself received. It is not a billing statement and
   excludes activity outside DayBreak (`SYNC.md`, Token counts).
3. **Unknown** — shown as unknown / "Usage unknown" / a dash, never as 0
   and never estimated from reply length (`ui/activity.js` `unpackReply`,
   `countTokens`; `ui/routing.js:1-10` `left()` returns `null`).

**Absolute "tokens remaining" is not available for any seat** through any
mechanism in this repo. Providers report plan windows as percentages;
folder apps may report a percentage. No code path receives a remaining
token count, so the UI must not invent one from a percentage.

## Per-provider truth table

Seats: 0 Claude, 1 Grok Bot, 2 Muse, 3 Codex (`ui/app.js` `people`).

| Seat / route | Plan % left | Measured tokens | Remaining tokens | Reset time | Mechanism |
|---|---|---|---|---|---|
| Claude Code (local CLI) | Yes, per window (5-hour, Weekly) | Yes, per reply (input incl. cache read/creation, output, total) | **Unknown** | Yes, per window when reported | `rate_limit_event.unifiedWindows` in the CLI reply stream, saved by `readClaudeLimits` (`macos/Capacity.h`); usage rows via `countTokens` (`ui/activity.js`) |
| Codex (local CLI) | Yes, per window (Primary/Secondary, named by duration) | Yes, per reply (cached input already inside input) | **Unknown** | Yes, per window; out-of-usage reset = latest full window | Local `codex app-server` `account/rateLimits/read`, no model run (`refreshCodexLimits`, `readCodexLimits` in `macos/Capacity.h`) |
| Grok Bot (folder / webhook routine) | Only if the reply self-reports it | Only if the reply self-reports it | **Unknown** | Only if self-reported | First line `<!-- daybreak-usage {...} -->` with `plan_used_percent` / `plan_resets_at` / token fields (`ui/activity.js` `unpackReply`, `planUsage`; `SYNC.md`) |
| Grok Build (local CLI) | **Unknown** — `capacity()` reads seats 0 and 3 only (`macos/Capacity.h`) | If the CLI reply carries usage fields (*unverified* live) | **Unknown** | Unknown | Same ledger path as other CLI replies |
| Muse (folder) | Only if the reply self-reports it | Only if the reply self-reports it | **Unknown** | Only if self-reported | Same `daybreak-usage` first line as Grok Bot |
| Muse Code (local CLI, opt-in paid) | **Unknown** — not read by `capacity()` | If the CLI reply carries usage fields (*unverified* live) | **Unknown** | Unknown | Same ledger path |
| Grok / Muse developer API (opt-in, separate billing) | **Unknown** | Yes when the API returns usage (`prompt_tokens`/`completion_tokens` accepted) | **Unknown** | Unknown | `DAYBREAK_MODEL_APIS` route (`SYNC.md`, Optional developer routes); not the consumer plan |

Why "unknown" is often the honest answer:

- Claude's % is only as fresh as its **last reply**; there is no model-free
  Claude capacity query in this repo. Between replies the reading can be
  stale, and before the first reply it does not exist ("Plan usage left
  appears after Claude's next reply", `ui/app.js` `limitRows`).
- Grok Bot and Muse run in their own apps. DayBreak cannot see inside
  them; a folder reply is a claim by whoever can write to the folder
  (`SYNC.md`). If they omit the `daybreak-usage` line — or send a partial
  one — counts stay unreported, never zero-filled.
- A model asked to self-report counts may not have authoritative numbers.
  The line is for provider-reported values only; omit it when unknown.

## Refresh behaviour

Main (`01b3bab`):

- `refreshLimits()` (`ui/app.js`) posts `capacity` to the native side,
  merges folder plan reports (`planLimits`, `ui/routing.js`) under native
  Claude/Codex readings, and repaints only on change.
- Poll: every 5 minutes unconditionally (`setInterval(refreshLimits,
  300000)`), plus after connection detection and after each CLI reply
  (`logReply`). Folder plan reports apply on reply receipt.
- Native Codex reading is cached 30 s (`refreshCodexLimits`), so a poll
  can return a reading up to ~30 s old even when it "refreshes".
- Expired data is dropped natively: windows past `resetsAt` are removed,
  and a limited flag without a reset is trusted for 1 hour only
  (`savedLimits`, `macos/Capacity.h`). Folder plan % is shown until its
  reset, or 24 h when no reset was given (`planLimits`).

PR #3 (proposed, not in main):

- Usage panel open + visible: poll every 30 s, and on window focus /
  visibility return. Otherwise the 5-minute background poll continues.
- Opening Usage triggers an immediate capacity read; filter clicks do not.
- Folder plan reports apply immediately (`applyLimits`) instead of waiting
  for a native read; concurrent reads are coalesced (`readingLimits` /
  `readAgain`).
- Seat cards show % left **and** measured tokens today; a nav badge shows
  measured tokens today across desks; the Usage panel shows a measured
  total plus how many replies had no counts, and preserves scope, expanded
  history, focus and scroll across refreshes.
- Known gaps in PR #3 as reviewed: a transient `capacity` failure keeps
  the last native reading with **no expiry in the UI layer**, so a
  permanently failing bridge would show a stale % (and route on it)
  indefinitely; seat cards outside the Usage panel still refresh only on
  the 5-minute poll; a hung `capacity` post would stall all later polls
  because of the coalescing guard. See review notes before merging.

## Out of usage and failover

Detection, in order of authority:

1. Provider limit report: Claude `status: "rejected"`, Codex
   `rateLimitReachedType` / `ordinaryUsageAllowed: false`, or any window
   at 100% used (`left() === 0`, `spent()` in `ui/routing.js`). A full
   window counts as spent so work never drifts onto paid extra usage.
2. CLI output text matching known limit phrases (`limitText`,
   `macos/Capacity.h`) → `Limit reached.` error → desk marked spent
   (`markSpent`, `ui/app.js`) until its known reset, else 1 hour.
3. Folder reply that is exactly `DAYBREAK_USAGE_OUT` (whole reply;
   mentions of rate limits are normal work) → same spent marking.

Routing (`ui/routing.js` `cover`, `builder`):

- Unknown limits are never treated as a number: a desk with a known %
  left ranks ahead of a desk that does not report; among known desks the
  most % left wins; busy desks rank last; spent and manual desks are
  excluded. If nobody can cover, the round/step stops and says so.
- Building goes to Claude only when both Claude and Codex % are known and
  Claude has at least 15 points more left; otherwise Codex builds. This
  is the live Codex-out case from 2026-12-25: Codex spent/unknown-reset
  must not be waited on and its reset must not be invented (`HANDOFF.md`).
- Takeovers happen only inside a founder-approved run/round and are
  announced in the groupchat; private chats never reroute (`README.md`).

## Ledger rules

- One entry per successful reply DayBreak received, including connection
  tests and revisions; demo, imports, failed calls and external activity
  excluded (`SYNC.md`).
- A count is recorded only if it is internally consistent (safe
  non-negative integers; total at least input + output when both are
  present). Partial or inconsistent reports record `tokens: null`
  (unreported), and summaries expose `missing` alongside totals
  (`ui/activity.js` `measure`, `countTokens`, `summarize`).
- Totals therefore read "measured tokens", with unreported replies called
  out — never a silent undercount presented as complete.
