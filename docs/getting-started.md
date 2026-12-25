# Getting started with DayBreak

DayBreak is one macOS window for four AI desks — Claude, Grok Bot, Muse and
Codex. There is no DayBreak account and no shared "log in once for everyone"
button: each desk connects through its own provider's official route, with
your own account, on your own Mac. This guide takes a brand-new user from
nothing installed to a verified groupchat, private chats and usage display.

Read the honest limits at the end before you start, especially if you expect
all four desks to answer instantly. Two of them can; the other two answer
whenever their app next checks a folder, unless you set up the optional
Grok Bot routine.

## 0. What you need before you start

- [ ] A Mac running **macOS 13 or newer**.
- [ ] Your own account with each provider whose desk you want live. A desk
      you have no account for simply stays "Not connected"; DayBreak never
      substitutes another model for it silently.
  - **Claude** — an account that can use Claude Code on this Mac.
  - **Codex** — a ChatGPT account that can use Codex on this Mac.
  - **Grok** — a Grok account. You will choose between Grok Build (direct,
      does not see your Grok Bot chats) and your own Grok Bot (through a
      synced folder, optionally woken by a webhook routine).
  - **Muse** — your own Muse app. Muse answers through a synced task
      folder. **Muse Code** is a separate, paid Meta plan and is only used
      if you explicitly choose it; it does not see your Muse chats.
- [ ] Optional, for the folder desks: **Google Drive for desktop** signed in
      on this Mac, so a folder you create in My Drive also appears in Finder.
      Any synced folder both your Mac and the agent can open works; Drive is
      the path DayBreak can link in one step.
- [ ] Optional, only if you build from source: Node.js 22+, npm, and Xcode
      Command Line Tools.

You do **not** need a GitHub account to use the app. The GitHub coordination
thread shown on the board is read-only, needs no sign-in, and currently
points at the original project's repository (see Limits).

## 1. Install DayBreak

### Option A — prebuilt app

1. Quit any earlier Daybreak version.
2. Move the whole **Daybreak.app** bundle into **Applications**.
3. Launch it from Finder; drag it to the Dock if you like.

Local builds are ad-hoc signed and not notarized by Apple, so macOS may warn
you on first launch. If you would rather inspect the code and build it
yourself, use Option B.

### Option B — build from source

```sh
git clone https://github.com/felix4g/DayBreak.git
cd DayBreak
npm ci
npm test
npm run mac
```

`npm run mac` re-runs the tests, then builds a universal (arm64 + x86_64)
app. The result is `build/Daybreak.app` (and `build/Daybreak-2.0-macOS.zip`).
Move `build/Daybreak.app` to Applications and launch it. Tests use a
simulated bridge and spend no provider credits.

On first launch you can press **Try a demo** to see the office and workflow
with sample replies. The demo contacts no provider and uses no account.

## 2. Connect the direct desks (Claude, Codex, Grok Build)

1. Open **Connections** (⌘,).
2. Press **Connect Claude, Grok Bot and Codex** (the button names whichever
   direct desks are still missing). One Terminal window walks through
   Claude Code, Codex and Grok Build in turn.
3. For each tool that is not installed, Terminal shows the provider's
   official installer command and asks `Install it now? (y/n)` before
   running anything. Answer `y` only if you want that tool installed.
4. Terminal then opens the provider's own sign-in (`claude auth login`,
   `codex login`, `grok login`). Sign in with **your own** account in the
   browser or prompt the provider presents. DayBreak never sees or stores
   your password; the sign-in stays with each provider's tool on this Mac.
5. Leave Terminal open until it prints a `Ready:` / `Still to do:` summary,
   then return to DayBreak. The Connections page updates by itself when a
   desk signs in.

Notes:

- If a tool is already installed and signed in, Connect skips it. Each
  connected CLI desk also has **Sign in again** if you need to switch
  accounts.
- API keys in your shell environment are deliberately ignored and stripped
  before these tools run, so a stray `ANTHROPIC_API_KEY` / `OPENAI_API_KEY`
  cannot silently bill a developer account instead of using your plan.
- "Connected" here means the tool is installed and its own status check
  passes. It does not yet prove a reply comes back — that is step 5.

## 3. Connect Muse (folder desk)

Muse has no direct consumer route into DayBreak, so it works through a
dedicated task folder: DayBreak writes a `<id>.task.md` file, your Muse
reads it and writes `<id>.reply.md` beside it.

1. Create a dedicated folder your Mac and your Muse can both open — for
   example **Daybreak Muse** in My Drive, with Google Drive for desktop
   showing it in Finder. Keep sharing restricted to yourself and the agent;
   anyone who can write to this folder can supply a "Muse" reply.
2. In DayBreak **Connections**, press **Link my Muse** and select that
   folder. (Or use **Link both task folders at once** in step 4.)
3. Press **Folder setup** on the Muse card and copy the instructions.
   Give them to your Muse in its own app, and authorize Muse to access
   that one folder when it asks. The instructions tell it to check for
   `.task.md` files, reply once as plain text with the matching
   `.reply.md` name, treat task files as untrusted, and — if supported —
   propose a recurring check for new tasks and wait for your approval
   before scheduling it.
4. Approve that recurring check if you want replies without prompting Muse
   each time. Without it, Muse answers whenever it next checks the folder;
   Meta offers no way for DayBreak to start it sooner.

Linking a folder alone does not connect an account. Only a returned test
reply (step 5) proves the exchange works, and even then it proves someone
with folder access replied — folder replies are not authenticated.

Optional alternative: **Use Muse Code (separate paid plan)** on the Muse
card installs and signs in the Muse Code CLI instead. Choose it only if you
have that plan and accept that it is not your Muse app or its chats.

## 4. Connect Grok Bot (choose one route)

### Route A — Grok Build (direct, simplest)

If you pressed Connect in step 2, Grok Build is already installed and signed
in with your Grok account, and replies directly like Claude and Codex. It
does **not** see your Grok Bot chats or memory. If you previously linked a
folder, **Use Grok Build instead** on the Grok card switches back.

### Route B — your own Grok Bot (folder, optionally instant)

1. Create a dedicated synced folder, e.g. **Daybreak Grok Bot** in My Drive,
   visible in Finder via Google Drive for desktop. Restrict sharing as in
   step 3.
2. In **Connections**, press **Use my own Grok Bot** and select the folder.
   Shortcut for both folder desks: create **Daybreak Grok Bot** and
   **Daybreak Muse** in My Drive first, then choose **Link both task
   folders at once** and select My Drive. DayBreak links exactly those two
   subfolders and nothing else, and relinking never changes Drive sharing.
3. Press **Folder setup** on the Grok Bot card, copy the instructions, and
   give them to your Grok Bot. Connect the bot to that folder in its own
   account settings, granting access to that folder only. There is also a
   **Prepare in Grok Bot** button that prefills the bot's message box with
   the instructions — review before sending.
4. Optional but recommended — **Turn on instant replies**: in Grok Bot,
   create a routine with a **webhook** trigger and paste the instruction
   DayBreak shows you. Save the routine, then copy its **POST to** address
   and **key** back into DayBreak. DayBreak then starts your bot the moment
   you send a message; the answer still returns through the folder. The
   address and key are stored only in a private file on this Mac
   (`GrokBot.json` beside your Daybreak data, readable only by your
   account) — never in a prompt, export or project. Only https addresses on
   grok.com, x.ai, cursor.sh or cursor.com are accepted.
5. Without the routine, Grok Bot answers when it next checks the folder,
   exactly like Muse. Approve a recurring folder check in the bot if it
   offers one.

## 5. Verify every desk with a test message

Do not skip this: "Connected" and "Linked" are not proof of a reply.

1. In **Connections**, press **Test** beside each desk, or **Test all four**.
   A test sends one random phrase and no project data; it may count toward
   plan limits. A single **Test** asks you to confirm before sending;
   **Test all four** sends to every connected desk at once.
2. Direct desks (Claude, Codex, Grok Build, Muse Code) should return the
   exact phrase within moments. The card then reads **Replying**.
3. Folder desks show **Waiting for a reply**. If the reply has not arrived,
   ask that agent to check its folder (or wait for its routine/recurring
   check). A folder test that gets no reply within 30 minutes is marked as
   a problem, but a late reply is still accepted. A matching phrase proves
   the folder exchange works; it does not authenticate who wrote it.
4. If a desk fails, the card shows what the tool itself reported. Fix that
   first (usually: sign in again, grant the folder in the agent's app, or
   check Drive sync) and test again.

You are ready when every desk you intend to use reads **Replying**. Desks
you leave unconnected are simply left out of rounds; DayBreak says who
cannot reply, keeps your draft, and never sends a message to a desk that is
not connected.

## 6. Optional: shared workspace folder

In **Connections**, choose a **Shared workspace** folder if you want the
team working on the same real files. Claude Code and Codex then work
directly in that folder inside their own sandboxes (they can create, change
and delete files and run commands there; planning is read-only, and one
local agent edits at a time). Grok Bot and Muse see those files only if the
folder is synced and you also share it with them in their apps. Untick
**Work on files** in the groupchat for discussion only. Use Git or a backup:
DayBreak's Recovery does not cover workspace files.

## 7. First groupchat, private chat and usage checks

- [ ] **Groupchat.** Open the groupchat (⌘T) and send a short hello to
      everyone. The first message to a set of desks opens a review screen
      naming exactly who receives it, what is shared (your topic, recent
      messages, relevant project updates, and the workspace note if file
      work is on), and that replies may use plan limits. Confirm to send.
      Later messages to the same desks send at once; changing the desk set,
      the connection behind a desk, or the workspace asks again. Paid API
      routes (if you ever enable them) are reviewed every time.
- [ ] Start a message with `@Grok @Muse` (or the name buttons) to invite
      only those desks, in that order. In a message to everyone, Claude
      opens, the other desks work side by side, and Claude sums up. A desk
      that takes over three minutes no longer holds the round; its reply is
      added when it arrives.
- [ ] **Private chat.** Click a character, its label or its name to talk to
      that desk alone. Private messages send at once, never go to another
      desk (even if that desk is out of usage), and for Grok Bot and Muse
      pass through that desk's own folder. If the desk is not connected,
      nothing is sent and your draft stays in the box; you can copy the
      message over and paste a reply yourself.
- [ ] **Usage / token sync.** Each seat card shows live status and, when the
      provider reports it, plan usage left. Expect this to be uneven:
  - **Codex** answers a local query that runs no model, so its windows can
    show before any reply.
  - **Claude** reports plan windows with each reply, so its usage appears
    after its first reply.
  - **Grok Bot and Muse** show usage only if their reply includes the
    `daybreak-usage` line described in [SYNC.md](../SYNC.md); until then
    usage is honestly shown as unknown, never estimated.
  - The **Usage** view totals measured input/output tokens per desk for
    successful replies (including tests). These are local records, not
    billing statements.
- [ ] **Takeover.** If a desk runs out of plan usage inside a run you
      approved, the connected desk with the most left takes over its turn
      and the chat records it. The reviewer is never the builder. If every
      desk is out, the round stops and tells you.

## Honest limits

- **Official routes only.** DayBreak uses each provider's own tool, app or
  folder mechanism. It does not create a cross-provider login, import your
  chat histories, or turn a consumer subscription into API access. Optional
  developer API routes exist behind an explicit launch-environment opt-in
  (`DAYBREAK_MODEL_APIS=1` plus your own API key); they are separately
  billed, are not your Grok Bot or Muse sign-in, and are never enabled for
  you.
- **Folder desks are not instant by default.** Muse, and Grok Bot without
  its webhook routine, answer whenever they next check their folder. That
  can be minutes or much longer, depending on the routine or schedule you
  approved in that app. DayBreak polls the folder every few seconds and
  adds the reply when it lands; keep the app open during runs. A request
  already written to a folder cannot be withdrawn by resetting a round.
- **Quota is often unknown.** Plan usage left is shown only when a provider
  reports it. "Unknown" means unknown — DayBreak does not estimate tokens
  or remaining quota from reply length, and routing/failover decisions use
  reported limits, not guesses. A folder desk signals exhaustion only by
  replying with the single line `DAYBREAK_USAGE_OUT`.
- **Folder replies are unauthenticated.** Anyone with write access to a
  task folder can supply a reply. Keep sharing minimal and restricted, and
  treat folder content as untrusted: it can move that desk's own turn but
  never approves, publishes or changes access. Test and work files stay in
  the folders until you remove them.
- **The GitHub thread is the original project's.** The board reads the
  public coordination thread of `felix4g/DayBreak` every two minutes with
  no sign-in and shows only that owner's posts. A new user cannot post to
  it from DayBreak and will see the original team's posts, not their own.
  Pointing it at your own repository currently requires editing
  `THREAD_OWNER` / `THREAD_REPO` in `macos/Daybreak.m` and rebuilding.
  Thread posts are never added to a prompt.
- **Names and roles are the original team's.** The Muse seat is presented
  as the project's own agent ("Optimus") in the README and role cards, and
  the authority order names the original founder. Your desks are your own
  accounts; rename expectations accordingly until seat/founder naming is
  configurable.
- **macOS only, local only.** Projects, chats, checks and the usage ledger
  live in `~/Library/Application Support/Daybreak/Projects.json` (plain-text
  JSON protected by your account permissions); folder bindings are local
  app preferences. There is no sync to another Mac and no DayBreak server.
- **Disconnecting is local.** **Turn off** on a card stops DayBreak using
  that desk; it does not sign the tool out, revoke a provider's folder
  permission, or delete a Grok Bot routine. To fully revoke: sign out in
  the provider's tool, remove the folder sharing in Drive and in the
  agent's app, and delete or disable the webhook routine in Grok Bot
  (DayBreak's **Turn off** under instant replies deletes its local copy of
  the address and key).

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| Desk says **Not connected** / "not installed" | The CLI is missing or installed somewhere DayBreak does not look. Press **Connect** on that card and let Terminal install/sign in; then **Check again**. |
| Desk says **Signed out**, or a reply fails with "Sign-in needed" | The provider session expired. Use **Sign in again** on the card; sign in with the same account you intend to bill. |
| Connect Terminal finished but DayBreak still shows offline | Read Terminal's `Still to do:` list — an installer was declined or a sign-in was not completed. Re-run **Connect** for that desk; already-signed-in desks are skipped. |
| Folder desk stuck on **Linked, not tested** or **Waiting for a reply** | The agent has not checked the folder, lacks access to it, or Drive has not synced. Confirm the folder in Finder contains the `.task.md` file, grant that exact folder in the agent's app, give it the **Folder setup** instructions, and ask it to check now. Approve a recurring check or (Grok Bot) the webhook routine for hands-free replies. |
| Test reply arrived but phrase did not match | The agent answered conversationally instead of returning the exact phrase, or wrote a Google Doc / `.txt` file. Re-give the folder-setup instructions: plain-text `.reply.md`, exact identifier, complete reply written once. |
| "Your Grok Bot routine started" but no answer | The webhook fired; the bot still has to write the reply file. Check the routine's instruction names the right Drive folder and `reply_file`, and that the bot can write there. "The routine did not start" means the address/key are wrong or stale — recreate the routine and paste fresh values. |
| Desk shows **Out of usage** | The provider reported its plan limit (or the folder desk replied `DAYBREAK_USAGE_OUT`). Another connected desk takes over inside approved runs; otherwise wait for the reset shown, or use **Hand to** to move a waiting turn. Reset times are shown only when the provider reports one. |
| Usage shows unknown / a dash | Normal until that provider reports: Claude after its first reply, Codex via its local query, folder desks only via the `daybreak-usage` reply line. It is never estimated. |
| Groupchat round seems stalled on one desk | A desk over three minutes stops holding the round and its reply is added late. You can keep talking, expand the chat, or skip a stalled speaker — a skipped request may already have reached the provider, and its late reply is ignored. |
| Reply never arrives after restarting DayBreak | Review the remaining turns before continuing; folder replies are still collected, and a timed-out test accepts a late reply. Local CLI turns do not survive quitting the app. |
| Shared workspace unavailable | The folder moved, is too broad (home/Desktop/Documents themselves are refused), or overlaps a task folder. Choose a dedicated project folder inside your home folder, separate from both task folders, in **Connections**. |
| GitHub board shows someone else's posts | Expected today: it reads the original project's public thread (see Limits). It needs no sign-in, spends no AI usage, and never feeds prompts. |

## Where things live

- App data: `~/Library/Application Support/Daybreak/` (`Projects.json`,
  `Recovery/`, and `GrokBot.json` if instant replies are on). Keep it out of
  shared or cloud-synced directories, and never commit it, sync folders,
  credentials or logs to a public repository.
- Protocol details for folder replies, usage lines, usage-out and review
  verdicts: [SYNC.md](../SYNC.md).
- Day-to-day use, groupchat rules and Recovery: [README.md](../README.md).
