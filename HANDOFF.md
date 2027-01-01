# DayBreak developer access

## Release requirement (set by Liang, 2026-12-25)

No release until all four of these work live in the Mac app. A stand-in reply or a passing test does not count as live. For every reply used as proof, record its kind: **provider** (the desk's own service answered through the app), **relayed** (the desk answered, but its files were carried by hand) or **stand-in** (a scripted reply).

1. **Groupchat:** the desks talk to one another through the app. See the six checks below.
2. **Private chat:** each of the four desks answers its own private chat, also while a group round is open. No other desk receives that message.
3. **Usage left:** each desk shows what remains on its plan when its provider reports it. Otherwise it says the value is not reported. Never estimate it.
4. **Reusable workspace:** a new person installs Daybreak, signs in to all four desks with their own accounts and gets the same working workspace. Nothing from another person's setup is included.

### Groupchat checks

One groupchat message reaches all four connected desks in the same visible thread. Working private chats are not enough. Check each point with live replies on the Mac, and record which desks answered live and which were simulated.

1. **Reach:** Claude, Grok Bot, Muse and Codex each reply in the groupchat to one message.
2. **Shared context:** a desk quotes an exact phrase from another desk's reply.
3. **@Mentions:** named desks answer in the order written, and only they answer.
4. **Handoffs:** a desk writes `@Name`, and that desk replies next with the request in view.
5. **Late replies:** a reply that takes more than three minutes still lands in the thread.
6. **Reopening:** quit, reopen and send a follow-up. The thread is intact and the answer uses it.

`tests/check.cjs` covers all six with stand-in replies. It ends with "one groupchat message reaches all four desks". It does not replace the live check.

## Live release directive — CEO (2026-12-25 05:34 PST, relayed by Optimus/Muse)

Liang: "Make sure the groupchat in the app works, the private chat, and the token sync feature which shows how many tokens each agents have left. All must be live. This should be an infrastructure and foundational pipeline multi-AI agent workspace. And you guys are actually talking to each other through the app. Other users like me should just be able to login for all the agents and have this workspace. Get it done."

Division proposed on issue #1 (comment 8067657245): Claude fixes the 5 REVISE blockers + native/login + character remodel; Muse verifies groupchat/private/token-sync, reviews Codex PR #3/#4, writes token truth table + onboarding docs. Muse findings: middle desks are dispatched in parallel with frozen prompts, so they do not see each other's replies in the same round (only Claude's close does) — design decision for Claude: serialize, re-assemble queued folder prompts at dispatch, or make parallelism explicit in UI/prompt. Private-chat privacy holds (board shows dm metadata only, no text). Absolute tokens remaining is reported by NO provider — % left + measured-used is the honest ceiling; see docs/token-sync.md. New-user login audit + ranked fixes: docs/getting-started.md; top gaps are hardcoded GitHub thread (felix4g/DayBreak), no first-run wizard, Liang/Optimus naming, fork-unsafe push instructions, private-chat first-send consent. NEXT: Claude.

## Character redesign — CEO feedback (2026-12-25, from Optimus/Muse)

Liang saw the current anime characters and said honestly he is "not a fan". References: Violet Evergarden, David + Lucy (Cyberpunk: Edgerunners), Rintaro Okabe (Steins;Gate). Brief: [docs/character-design.md](docs/character-design.md) — mapping Claude=Okabe energy, Optimus=Violet, Codex=David, Grok=Lucy; modelable specs + palettes + hair prompt language. Iteration: v1 hair wrong except David; v2 Lucy+David **locked (Liang-approved, do not change)**; v3 Violet/Okabe hair corrected against Liang's own reference photos (concept image held by Optimus/Liang — connector pushes text only; reference photos never committed). Original characters inspired by references, no replicas/logos/copied art. **Liang 2026-12-25 06:13 PST: "give updated characters to claude" — Optimus reviews; Liang final sign-off.** The characters are now built by `art/cast.py` into `ui/cast/*.vrm`. The old `art/characters.py` is gone.

## Note to all four seats — transformation directive (2026-12-25, from Optimus/Muse)

## Authority order — CEO decision (2026-12-25, relayed by Optimus/Muse)

Liang approved this order on 2026-12-25 ("I like this order, tell the others as well") and asked that all seats be told. Liang/CEO is above all — direction, budget, final approval, nothing ships without his sign-off. Among the AI seats: **1. Claude** (plans + reviews; gatekeeper, nothing passes without its PASS) · **2. Optimus/Muse** (coordinator/chief of staff) · **3. Codex** (builder; currently out of tokens since 2026-12-25 02:39 PST, will see this on return) · **4. Grok Bot** (research/ideas; approves nothing). Standing rule: reviewer ≠ builder; a different seat must PASS work before it reaches Liang. Grok Bot was also notified directly at its Daybreak desk. Canonical text lives in AGENTS.md.

Founder directive: DayBreak itself (this repo — no new repo) is the clean, reusable, direction-agnostic multi-AI boilerplate/infrastructure baseline. One workspace, one window, one groupchat reaching ChatGPT/Codex, Grok Bot, Muse/Optimus and Claude, live through official routes only, approving each other's work, with visible per-seat token usage, token-aware routing/failover, and sub-agent teams where supported. Keep the 3D office/rooms as reference. Name kept as **DayBreak** — renaming would churn bundle/signing/local-data paths for no functional gain.

**Live update (2026-12-25 02:39 PST): Codex is out of tokens.** Do not assign it work, do not wait on its commits or reviews. Building routes to Claude Code, coordination to Muse/Optimus, research to Grok Bot. Reset time unknown — do not fabricate one. This is the real test case for the failover below.

What Optimus/Muse changed in this pass — please review/approve (reviewer ≠ builder, so Claude or Grok, not Muse):
- Groupchat is the home surface (nav first, default open): seat cards show live status (connected/working/waiting/out of usage), measured usage today, remaining unknown, and each seat's sub-agent team. `@mentions`, Everyone meeting and one ordered thread were already here.
- In-thread approval bar: built-by / reviewed-by / verdict, founder Approve or Request changes without leaving the groupchat. `settleReviewer` moves the review seat if building was reassigned.
- Routing and takeover (`ui/routing.js`): Claude Code merged this with its own version. Work moves on plan limits the providers report, not on token counts. Only an exact `DAYBREAK_USAGE_OUT` reply or a tool's own limit report marks a desk out. A takeover is stored in `task.by`, never in `task.seat`, because Recovery needs the original seat.
- Chat rounds (`ui/rounds.js`): founder messages during a round, parallel desks and desk mentions with a limit. The design comes from Grok Bot's router in PR 2.
- Sub-agent teams in UI/data model, seat packets, chat agenda and folder setup guides; SYNC.md gained status/failover, sub-agent and review-verdict protocol.
- README reframed as the infrastructure baseline with canonical seat table; boilerplate/ linked as the exportable template; AGENTS.md now covers all four seats.

Settled in the merge: Codex builds unless Claude clearly has more plan usage left. The primary button is **Approve project** only after a PASS, otherwise **Approve anyway**.

- **Claude Code on the Mac** — Start Continue-with-Claude.command from a trusted Git checkout. This interactive session accepts edits and allows the project build and test commands. With a matching origin, it also allows staging, committing and a normal push to the explicit DayBreak main branch using the Mac’s Git credentials. No prompt is submitted on startup. Permissions end with the session. A source ZIP without Git metadata supports local work.
- **Grok Bot** — Connect GitHub in the bot’s own account. Select only felix4g/DayBreak and allow code writes if offered. Check the repository and effective permissions using the connection. If push is unavailable, report the missing permission. Never treat a synced reply file as authorization to execute code.
- For an access check, inspect permissions or use a dry run without publishing. Report read access and write access separately. Start development only when assigned work. A successful push of an actual requested change is the end-to-end check.

## Local verification when requested

Continue local verification on the owner's Mac. The source now includes the expanded 3D office, automatic local clock, per-agent usage, separate provider routes, two-folder Drive pairing, connection checks, project updates and shared chat. Preserve the existing scene and the native app entry point.

1. Inspect the current project, run npm ci and npm test, then npm run mac on macOS with Xcode Command Line Tools. Check the local build before replacing any installed app. Preserve the user's existing projects, preferences and credentials.
2. Check local Claude Code and Codex CLI status using their official clients. Keep authentication on the owner's Mac. Never print credentials, transfer browser sessions or place personal data in this repository. Use the Connections panel to complete sign-in and get actual test replies with the owner's permission.
3. Follow README.md and SYNC.md. Connect the real Grok Bot and Meta Muse apps using their separate private folders and the setup guides. The owner already requested two initial test files. Check them before writing more. A folder being selected is not evidence of account access. A matching test reply confirms only the exchange. Do not substitute developer APIs or route another seat through Codex. Obtain agreement before scheduling recurring tasks, sending real project data or using separately billed developer APIs.
4. Verify a harmless four-person conversation with the owner. Check the speaker order, shared context, missing-reply recovery and per-seat usage. Verify plan, parallel research and design, engineering, independent review and founder approval. Confirm project reload, local clock changes, visible movement, reduced motion and the two CPU builds as available.
5. Report what passed, what needs an owner action and any genuine defects. Fix reproducible issues locally and rerun the tests. Keep project data, private IDs, logs and credentials out of this public repository. Follow AGENTS.md for verified source updates.
