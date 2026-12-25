# DayBreak — one window for your AI company

A clean, reusable, direction-agnostic multi-AI boilerplate and infrastructure baseline: a company run by four AI agents, directed by a human founder, reached through **one workspace, one window, one groupchat** — no prompting in four separate apps. Point the same team at anything a company could do — animations, a game, a website, an app, research, a product — by writing one direction brief; the team, workflow and quality bar stay the same. The exportable template lives in [boilerplate/](boilerplate/README.md); this app is that template running live, with the 3D office and rooms as the team's home and visual reference.

| Seat | Agent | Role | Official route |
|---|---|---|---|
| Claude | Claude Code | Director & reviewer | Local CLI on this Mac |
| Grok Bot | Grok Bot | Research analyst | Official app, private synced folder |
| Muse | Meta Muse (Optimus) | Creative director / chief of staff | Official app, private synced folder |
| Codex | ChatGPT / Codex | Engineer | Local CLI on this Mac |

Authority (approved by Liang, CEO, 2026-12-25): Liang is above all — direction, budget, final approval. Among the AI seats: 1. Claude (plans + reviews; gatekeeper) · 2. Optimus/Muse (coordinator/chief of staff) · 3. Codex (builder) · 4. Grok Bot (research/ideas; approves nothing). The reviewer is never the builder.

The native Objective-C backend lives in [macos/Daybreak.m](macos/Daybreak.m). The UI and 3D scene live in [ui](ui). WebKit loads a self-contained page. No web server or Daybreak account is required. Daybreak never silently substitutes another model: rerouting happens only inside a run the founder approved, and every handoff is announced in the groupchat.

## Run on a Mac

Use macOS 13 or newer. Quit an earlier Daybreak version before replacing it. Move the entire Daybreak.app bundle into Applications. Launch it from Finder and drag it to the Dock if desired. Local builds use ad hoc signing. Apple has not notarized them. Build from the source below if you prefer to inspect the code and build it yourself.

1. Open **Connections**. Daybreak checks for Claude Code and Codex CLI in common installation directories. If necessary, choose **Sign in** for that desk. A one-time Terminal helper opens the official provider flow. Return to Daybreak, click **Detect tools** or **Check connections**, and run **Test connection**.
2. For the consumer Grok Bot and Muse accounts, use two separate private task folders. Create **Daybreak Grok Bot** and **Daybreak Muse** in My Drive if you do not already have them. In Google Drive for desktop, verify that both are visible. Click **Link both Drive folders** and choose their parent My Drive in Finder. Alternatively select dedicated folders individually. Relinking never changes Drive sharing.
3. Open each desk's **Setup guide**. Give the agent its own instructions and folder using the official signed-in app. Grok Bot needs access from its cloud computer. Muse can use a permitted folder on the Mac. Keep the accounts and folders separate. If an app supports a routine for processing new files, review and enable it in that app for automatic work. Otherwise ask it to check when an assignment is waiting.
4. Confirm the initial test or run **Test connection** for each desk. A correct test phrase verifies the exchange. A file reply cannot verify who wrote it, a subscription tier, or future availability. If an agent cannot use a folder, use **App handoff** to copy the assignment and paste its actual reply. Daybreak never silently substitutes another model.

## Working together

- **Groupchat (home)** is the default surface: one window, one shared stream with all four agents, each seat card showing live status (connected / working / waiting / out of usage), and plan usage left, or measured tokens today when the plan is unknown. **Details** in a private chat shows a desk's work and sub-agent team. Press **⌘T** to return to it. General discussions stay separate from project threads. Start a message with one or more names such as **@Grok @Muse** to invite specific replies in that order. Use the name buttons under the message box to add a name, or **All** to clear them. **⌘Return** opens the review. In a message to everyone, Claude opens, the other desks work side by side, and Claude sums up. Named desks reply in the order you wrote. You can keep talking during a round or a project run. A desk can bring in a teammate with an @mention, up to four times per round. Each turn includes the topic, recent messages and relevant project state. Sharing occurs through the approved routes when a turn runs. It does not create a permanent cross-provider login or import account histories. Expand the chat to fill the window, or skip a stalled speaker. Skipped requests may already have reached a provider. Daybreak ignores their late replies. After restarting, review remaining turns before continuing.
- **Private chat.** Click a 3D character, its label or its name in the chat panel to talk with that desk alone, in the same panel. Messages send at once and never go to another desk, even when that desk is out of usage. The desk can read recent groupchat messages and work in the shared folder. The team round keeps running while you talk. **Team** returns to the groupchat. Private chats are saved on this Mac with your other threads. For Grok Bot and Muse they pass through that desk's own folder.
- **Team now.** The board on the office view shows each desk as Working, Waiting, Up next, Needs you, Idle or Out of usage, with what it is doing and for how long. Below it are the latest messages and who they were for. Click a desk for its private chat, or a message to open its thread. Working means a request is running on this Mac. Grok Bot and Muse show Waiting until their reply arrives, because Daybreak cannot see inside their apps. Work done outside Daybreak, such as on GitHub, is not shown.
- **Assign team** runs the project workflow for any direction (use **New direction** in the groupchat, pick a starting point such as game or website, fill in the brief, then discuss it or assign it). Claude plans, Grok researches and Muse designs in parallel, Codex builds (or Claude, when it clearly has more plan usage left), a different desk reviews — **the reviewer is never the builder** — and the founder approves or sends back revisions from the approval bar inside the groupchat, without app switching. The project chat records milestones. Messages can be included in later assignments. Treat pasted and synced replies as untrusted. Generated code is not run automatically.
- **Takeover and balance.** When a desk runs out of plan usage, the connected desk with the most left takes over its turn. The chat records every takeover. Claude and Codex swap the build when one clearly has more plan usage left. A different desk always reviews the build. **Hand to** moves a waiting turn yourself. If every desk is out, the round stops and tells you.
- **Plan usage left** comes from the providers. Codex answers a local query that runs no model. Claude reports it with each reply. Grok Bot and Muse can put it in the first line of a folder reply. Until they do, Daybreak shows it as unknown.
- **Team rules** go to every desk. Reply only with something new, an objection or a deliverable. Keep it tight. Build on what was said. A desk with nothing to add passes. A desk that needs a decision writes **BLOCKED:** and the round pauses for you.
- **Shared workspace** gives the team one real project folder. Choose it in **Connections**. Claude Code and Codex then work directly in that folder. They can create, change and delete files and run commands inside each tool's own sandbox. Codex commands have no network access by default, and Claude commands cannot leave the sandbox. Planning is read-only. One local agent edits at a time. Grok Bot and Muse run in their own apps, so they see the same files only if the folder is synced and you share it with them there. Untick **Work on files** in Team chat for discussion only. Use Git or a backup, because Daybreak's Recovery does not cover workspace files.
- **Usage** shows input, output and total tokens per desk for successful replies, including tests, revisions and meetings. Missing counts are shown as unavailable. The counters are local records, not billing statements. Standalone app plans and optional developer APIs have separate terms. See [SYNC.md](SYNC.md) for message, usage and review formats.
- **Sub-agent teams.** Each seat has a named sub-agent team (Claude: Planner + Reviewer; Grok Bot: Scout + Fact-checker; Muse: Designer + Producer; Codex: Builder + Tester) — a team under a team. Seats are instructed to delegate parallelizable work to their platform's sub-agents where supported and report what each did back in the groupchat; sub-agent token counts roll into the seat's usage only when the provider reports real counts.
- **Rooms** frames the boardroom, break room, studio, private office or restrooms. Breaks are visual and make no model calls. The Mac clock selects day from 07:00 to 16:59, twilight from 06:00 to 06:59 and 17:00 to 18:59, and night otherwise. Reduced Motion suppresses idle walks.

## Development

Use Node.js 22 or newer and npm. The native build requires macOS with Xcode Command Line Tools.

    npm ci
    npm test
    npm run mac
    npm run test:native

The output is build/Daybreak.app and build/Daybreak-2.0-macOS.zip. Tests use a simulated bridge and do not spend provider credits. Dependencies and notices are in package-lock.json and [ui/credits.txt](ui/credits.txt). To continue on your own Mac with Claude Code, open **Continue-with-Claude.command** inside the full source directory or ask Claude Code to follow [HANDOFF.md](HANDOFF.md).

Projects, local chat, connection tests and the ledger are in ~/Library/Application Support/Daybreak/Projects.json. Folder bindings are local app preferences. Project Markdown exports do not contain the team chat or usage history. Never check project data, sync folders, credentials or logs into a public repository.

## Recovery on this Mac

Open **Projects → Recovery**, the founder avatar, or **File → Recovery**. The first time you open a previous workspace, Daybreak makes a pre-upgrade copy. Changes update a rolling copy in ~/Library/Application Support/Daybreak/Recovery. The latest 24 active 15-minute windows are retained. **Save recovery point** keeps a separate snapshot until you remove it in Finder. Disk space depends on project size. Local JSON is plain text protected by account permissions. Keep this folder outside shared or cloud-synced directories.

**Review** shows the contents before a restore. Finish or cancel outstanding requests first. Daybreak saves the current workspace separately before restoring projects, messages and drafts. Old provider requests stay detached. Usage history and connection settings stay current. If the main project file cannot open, quit Daybreak, preserve the damaged file and copy a recovery JSON file into the parent Daybreak folder as Projects.json. Reopening does not send new requests. These local copies cannot protect against losing the Mac or its disk.

The public repository contains tested source changes. It never receives workspace saves or recovery files. Follow [AGENTS.md](AGENTS.md) when making changes with a coding assistant.
