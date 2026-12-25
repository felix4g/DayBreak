# DayBreak — one window for your AI company

A clean, reusable, direction-agnostic multi-AI boilerplate and infrastructure baseline: a company run by four AI agents, directed by a human founder, reached through **one workspace, one window, one groupchat** — no prompting in four separate apps. Point the same team at anything a company could do — animations, a game, a website, an app, research, a product — by writing one direction brief; the team, workflow and quality bar stay the same. The exportable template lives in [boilerplate/](boilerplate/README.md); this app is that template running live, with the 3D office and rooms as the team's home and visual reference.

| Seat | Agent | Role | Official route |
|---|---|---|---|
| Claude | Claude Code | Director & reviewer | Local CLI on this Mac |
| Grok Bot | Grok Bot or Grok Build | Research analyst | Your Grok Bot through its folder, or the local Grok Build tool |
| Muse | Meta Muse (Optimus) | Creative director / chief of staff | Official app, private synced folder. Muse Code is optional and paid |
| Codex | ChatGPT / Codex | Engineer | Local CLI on this Mac |

Authority (approved by Liang, CEO, 2026-12-25): Liang is above all — direction, budget, final approval. Among the AI seats: 1. Claude (plans + reviews; gatekeeper) · 2. Optimus/Muse (coordinator/chief of staff) · 3. Codex (builder) · 4. Grok Bot (research/ideas; approves nothing). The reviewer is never the builder.

The native Objective-C backend lives in [macos/Daybreak.m](macos/Daybreak.m). The UI and 3D scene live in [ui](ui). WebKit loads a self-contained page. No web server or Daybreak account is required. Daybreak never silently substitutes another model: rerouting happens only inside a run the founder approved, and every handoff is announced in the groupchat.

## Run on a Mac

Use macOS 13 or newer. Quit an earlier Daybreak version before replacing it. Move the entire Daybreak.app bundle into Applications. Launch it from Finder and drag it to the Dock if desired. Local builds use ad hoc signing. Apple has not notarized them. Build from the source below if you prefer to inspect the code and build it yourself.

1. Open **Connections** and press **Connect**. One Terminal window goes through Claude Code, Codex and Grok Build. For each one it shows the provider's official installer and asks before running it, then opens the provider's own sign-in. Daybreak notices when you finish.
2. Press **Test** to get a real reply from every connected desk. A problem shows what the tool itself reported.
3. **Grok Bot** can reply in two ways. **Grok Build** is xAI's own tool, uses your Grok account and replies directly, but it does not see your Grok Bot chats. To talk to your own Grok Bot instead, choose **Use my own Grok Bot**, pick its synced task folder, then choose **Turn on instant replies** and paste the address and key of a webhook routine you made in Grok Bot. Daybreak starts that routine with each message, and the answer returns through the folder.
4. **Muse** answers from your own Muse app through its task folder, whenever it next checks that folder. Meta offers no way to start it sooner. **Muse Code** replies directly but needs its own paid Meta plan, so Daybreak uses it only if you choose it.
5. To link both task folders at once, create **Daybreak Grok Bot** and **Daybreak Muse** in My Drive, make sure Google Drive for desktop shows them, and choose **Link both task folders at once**. Relinking never changes Drive sharing. **Folder setup** has the instructions to give each agent.

Daybreak never sends a message to a desk that is not connected. It says who cannot reply, keeps your draft and offers the fix. In a private chat you can still copy the message over and paste the reply yourself.

## Working together

- **Groupchat (home)** is the default surface: one window, one shared stream with all four agents, each seat card showing live status (connected / working / waiting / out of usage), and plan usage left, or measured tokens today when the plan is unknown. **Details** in a private chat shows a desk's work and sub-agent team. Press **⌘T** to return to it. General discussions stay separate from project threads. Start a message with one or more names such as **@Grok @Muse** to invite specific replies in that order. Use the name buttons under the message box to add a name, or **All** to clear them. **⌘Return** sends. The first message to a desk opens a review of who gets it, and later ones send at once. Desks that are not connected are left out. If one desk fails, the chat says why and the others still reply. An app that takes over three minutes no longer holds the round, and its reply is added when it arrives. In a message to everyone, Claude opens, the other desks work side by side, and Claude sums up. Named desks reply in the order you wrote. You can keep talking during a round or a project run. A desk can bring in a teammate with an @mention, up to four times per round. Each turn includes the topic, recent messages and relevant project state. Sharing occurs through the approved routes when a turn runs. It does not create a permanent cross-provider login or import account histories. Expand the chat to fill the window, or skip a stalled speaker. Skipped requests may already have reached a provider. Daybreak ignores their late replies. After restarting, review remaining turns before continuing.
- **Private chat.** Click a 3D character, its label or its name in the chat panel to talk with that desk alone, in the same panel. Messages send at once and never go to another desk, even when that desk is out of usage. The desk can read recent groupchat messages and work in the shared folder. The team round keeps running while you talk. **Team** returns to the groupchat. Private chats are saved on this Mac with your other threads. For Grok Bot and Muse they pass through that desk's own folder.
- **Team now.** The board on the office view shows each desk as Working, Waiting, Up next, Needs you, Idle or Out of usage, with what it is doing and for how long. Below it are the latest messages and who they were for. Click a desk for its private chat, or a message to open its thread. Working means a request is running on this Mac. Grok Bot and Muse show Waiting until their reply arrives, because Daybreak cannot see inside their apps. Posts from the public coordination thread on GitHub are marked **GitHub**, and a desk that was asked there shows Asked until it posts. Daybreak reads that thread every two minutes without a sign-in or AI use. It shows only posts from the owner's account and never adds them to a prompt. To use another repository, change `THREAD_OWNER` and `THREAD_REPO` in `macos/Daybreak.m`.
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
