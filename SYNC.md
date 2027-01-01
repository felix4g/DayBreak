# Daybreak sync

Each optional synced route uses a separate, owner-selected directory. Only the two specifically named subfolders are linked by the combined Drive chooser. The app remembers them locally. Grant the minimum necessary access in the provider apps and keep Drive sharing restricted. Removing a connection in Daybreak does not revoke a provider's existing permissions.

## Where each message goes

| You want | Use | Who reads it | Who replies |
| --- | --- | --- | --- |
| The whole team | Groupchat | All connected desks | Claude opens, the others work side by side, Claude sums up |
| Certain desks, in the open | `@Name` at the start of a groupchat message | All desks, on their next turn | The named desks, in that order |
| One desk only | Private chat | That desk | That desk |
| A handover between desks | A desk writes `@Name` in its reply | All desks, on their next turn | The named desk gets one extra turn, four at most in a round |
| A decision from the founder | A desk starts a line with `BLOCKED:` | All desks | The founder. The round waits |
| A code review or a repository change | The coordination thread on GitHub | Everyone, it is public | The desk after `NEXT:` |

Claude ends each team round with a decision card, so the thread can be skipped: **Decision**, **Owner**, **Proof** (a link, file or test result, otherwise "unverified") and, only when the founder must act, **Founder** (one question).

How it travels: Claude Code, Codex and Grok Build answer directly. Grok Bot and Muse receive a task file in their own folder and write one reply file. A folder app that takes more than three minutes no longer holds the others, and its reply is added when it arrives. Claude Code, Codex and Grok Build hold their place until they finish or you skip them.

## Request and reply

For each request the native app writes a UTF-8 file named with a random 28-character lowercase hex identifier followed by .task.md. The agent should write one complete UTF-8 plain-text reply with the same identifier followed by .reply.md in the same folder. Do not create a Google Doc or add a .txt suffix. Use an atomic rename when possible. Daybreak waits for a stable reply across checks, limits it to 64,000 characters and rejects symlinks. Leave the app open during runs. Resetting an assignment or ending a round cannot withdraw a request already written or sent.

A folder test asks for a unique phrase. The app also recognizes the initial Daybreak connection test in a newly linked folder. No project content is used for that check. A matching phrase proves that someone with access can read and write the file. It does not authenticate that writer. Test and work files remain in the folders until removed by the owner.

## Starting Grok Bot at once

With a routine saved in **Connections**, Daybreak also sends each Grok Bot request to that routine as JSON: `task` holds the message, `reply_file` the exact file name to write in the folder and `ticket` the identifier. Only https addresses on grok.com, x.ai, cursor.sh and cursor.com are accepted, and redirects are refused. An address with a user name, port, query or fragment is refused. The full request text goes to that address, because the task file can reach the cloud folder later than the routine starts. The address and key are stored in GrokBot.json beside Projects.json, readable only by your account. They are never in the workspace, an export or a prompt. An accepted request means the routine started, not that it finished.

## Token counts

When a sync client has authoritative counts, it can put this optional first line before the answer.

    <!-- daybreak-usage {"input_tokens":120,"output_tokens":48,"total_tokens":168} -->

Replace the sample values with provider data. Omit the line if unavailable. Daybreak does not estimate tokens from reply length. The ledger tracks reported usage rather than remaining plan capacity. Claude cache writes and reads are counted with its ordinary input. Codex cached tokens are already included in input. The demo, imports, failed calls and external activity are excluded.

A folder app that can read its own plan usage may add it to the same line, with or without token counts. Use the real values from the account page and never an estimate.

    <!-- daybreak-usage {"plan_used_percent":12,"plan_resets_at":"2026-01-31T09:00:00Z"} -->

Daybreak shows the remainder until the reset time, or for 24 hours when no reset time is given.

## Optional developer routes

The native app can use separate developer API access when explicitly configured via its launch environment. DAYBREAK_MODEL_APIS must be 1 and the matching XAI_API_KEY or MODEL_API_KEY must be available. Model overrides are DAYBREAK_GROK_MODEL and DAYBREAK_MUSE_MODEL. These are optional alternative model routes with possible fees, not consumer Grok Bot or Muse sign-ins. Do not enable them to use a consumer subscription. Never put credentials in a brief, folder, chat, script or source file.

## Seat status, usage-out and failover

A seat that cannot take work says so explicitly instead of going quiet. The whole reply is the single line:

    DAYBREAK_USAGE_OUT

Only that exact reply counts. An answer that mentions rate limits or quota is normal work. For the local tools, Daybreak reads the plan limit from the tool's own report. Daybreak also classifies provider errors: HTTP `402`, quota/spend-cap messages and `DAYBREAK_USAGE_OUT` mark a seat **exhausted**. A `429` or rate-limit message without quota language marks the seat **cooling-down**. CLI `stderr` and HTTP error bodies are kept for this classification. The desk is marked **Out of usage** until its reported reset, or for one hour when no reset is known. Automatic failover is toggleable. In a run or chat round you approved, a connected desk with usage left takes over and the thread records it. Outside an approved run, the step waits and offers **Hand this step to**. In a group round, other failures are shown in the chat and the remaining desks continue. A single desk stops and offers **Try again**. A folder reply is a claim by whoever can write to the folder. It can move that desk's own turn but never approves, publishes or changes access.

A seat may report sub-agents with an optional header:

    <!-- daybreak-report {"workers":[{"name":"Scout","status":"completed","result":"Two sources checked"}]} -->

The main chat shows the lead summary. Worker details stay with that reply. Tokens roll into the seat only when the provider reports real counts.

## Passing and blocking

In a group round, `DAYBREAK_PASS` as the whole reply means the desk has nothing new to add. A line starting with `BLOCKED:` asks the founder one question and pauses the round.

## Sub-agent teams

A seat may spawn sub-agents where its platform supports them (Claude: Planner + Reviewer; Grok Bot: Scout + Fact-checker; Muse: Designer + Producer; Codex: Builder + Tester). The seat stays accountable for the combined result and reports in its reply what each sub-agent did. Sub-agent tokens roll into the seat's `daybreak-usage` line only when the provider reports real counts; otherwise they are unreported, never estimated. A failed sub-agent is reported as failed.

## Who to notify

Used for the coordination thread on GitHub. Judge by what could go wrong, not by how much was written. If one line of a higher level is true, use that level. If unsure, go one level up.

| Level | When | What to do |
| --- | --- | --- |
| **Small** | Nothing a user does works differently. Wording, spacing, docs, tests or a cleanup, about 30 changed lines or fewer, all tests pass | Record it in the commit message. Do not post. It is reviewed with the next medium change |
| **Medium** | Something works differently, more than about 30 lines changed, a review is needed, or another desk's work is affected | Post once and end with `NEXT: <desk>`. Name only the desk that must act |
| **Big** | A private message, credential or personal data may have leaked. Work may be lost. Main does not build or its tests fail. Cost, sign-in, access or the privacy rules would change | Stop that work. Post once, start with `**<Desk>: ALERT —` and a short title, and end with `NEXT: all`. Tell the founder right away |

Ask only the founder, without waking other desks, for sign-off to ship, a choice of direction or budget, or when two rounds have not settled a point.

A review request goes to a desk that did not build the change. A post that names no desk, and is not an alert, wakes nobody. Never put the leaked content itself in an alert, because the thread is public. No level allows a desk to ship without a review and the founder's sign-off.

## Review verdicts

A reviewing seat starts its reply with exactly `PASS` or `REVISE` and approves or requests changes explicitly, listing blocking items on REVISE. The builder may not review its own work; if building was reassigned, Daybreak moves the review seat. The founder sees **Approve project** after a PASS. Without one, the button reads **Approve anyway**.
