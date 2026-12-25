# Daybreak sync

Each optional synced route uses a separate, owner-selected directory. Only the two specifically named subfolders are linked by the combined Drive chooser. The app remembers them locally. Grant the minimum necessary access in the provider apps and keep Drive sharing restricted. Removing a connection in Daybreak does not revoke a provider's existing permissions.

## Request and reply

For each request the native app writes a UTF-8 file named with a random 28-character lowercase hex identifier followed by .task.md. The agent should write one complete UTF-8 plain-text reply with the same identifier followed by .reply.md in the same folder. Do not create a Google Doc or add a .txt suffix. Use an atomic rename when possible. Daybreak waits for a stable reply across checks, limits it to 64,000 characters and rejects symlinks. Leave the app open during runs. Resetting an assignment or ending a round cannot withdraw a request already written or sent.

A folder test asks for a unique phrase. The app also recognizes the initial Daybreak connection test in a newly linked folder. No project content is used for that check. A matching phrase proves that someone with access can read and write the file. It does not authenticate that writer. Test and work files remain in the folders until removed by the owner.

Daybreak also writes `team.md` in the task folder so the seat can read the live shared transcript. A reply may end with `<!-- daybreak-complete -->` or a sibling `.reply.done` file. That completion marker is accepted together with the stable-read check; unmarked files still need two matching reads.

## Token counts

When a sync client has authoritative counts, it can put this optional first line before the answer.

    <!-- daybreak-usage {"input_tokens":120,"output_tokens":48,"total_tokens":168} -->

A seat may also report sub-agents with:

    <!-- daybreak-report {"workers":[{"name":"Scout","status":"completed","result":"Two sources checked"}]} -->

Replace the sample values with provider data. Omit the line if unavailable. Daybreak does not estimate tokens from reply length. App handoffs can record user-supplied counts on the project reply form. The ledger tracks reported usage rather than remaining plan capacity. Claude cache writes and reads are counted with its ordinary input. Codex cached tokens are already included in input. The demo, imports, failed calls and external activity are excluded.

A folder app that can read its own plan usage may add it to the same line, with or without token counts. Use the real values from the account page and never an estimate.

    <!-- daybreak-usage {"plan_used_percent":12,"plan_resets_at":"2026-01-31T09:00:00Z"} -->

Daybreak shows the remainder until the reset time, or for 24 hours when no reset time is given.

## Optional developer routes

The native app can use separate developer API access when explicitly configured via its launch environment. DAYBREAK_MODEL_APIS must be 1 and the matching XAI_API_KEY or MODEL_API_KEY must be available. Model overrides are DAYBREAK_GROK_MODEL and DAYBREAK_MUSE_MODEL. These are optional alternative model routes with possible fees, not consumer Grok Bot or Muse sign-ins. Do not enable them to use a consumer subscription. Never put credentials in a brief, folder, chat, script or source file.

## Seat status, usage-out and failover

A seat that cannot take work says so explicitly instead of going quiet. The whole reply is the single line:

    DAYBREAK_USAGE_OUT

Only that exact reply counts. An answer that mentions rate limits or quota is normal work. For the local tools, Daybreak reads the plan limit from the tool's own report. Daybreak also classifies provider errors: HTTP `402`, quota/spend-cap messages and `DAYBREAK_USAGE_OUT` mark a seat **exhausted**. A `429` or rate-limit message without quota language marks the seat **cooling-down** for a bounded wait. HTTP `400` is a rejected request unless the body names quota. CLI `stderr` and HTTP error bodies are kept for this classification. The desk is marked **Out of usage** until its reported reset, or for one hour when no reset is known. Reset time stays **unknown** unless the provider reports one — never guess. Automatic failover is toggleable. In a run or chat round you approved, a connected desk with usage left takes over and the thread records a visible failover badge. When failover is off, the step waits and offers **Hand this step to**. Independent review never falls back onto the author's own provider and model. A folder reply is a claim by whoever can write to the folder. It can move that desk's own turn but never approves, publishes or changes access.

## Passing and blocking

In a group round, `DAYBREAK_PASS` as the whole reply means the desk has nothing new to add. A line starting with `BLOCKED:` asks the founder one question and pauses the round.

## Sub-agent teams

A seat may spawn sub-agents where its platform supports them (Claude: Planner + Reviewer; Grok Bot: Scout + Fact-checker; Muse: Designer + Producer; Codex: Builder + Tester). The seat stays accountable for the combined result and reports in its reply what each sub-agent did, preferably with a `daybreak-report` workers payload. The main chat shows the lead summary; worker details stay collapsible. Sub-agent tokens roll into the seat's `daybreak-usage` line only when the provider reports real counts; otherwise they are unreported, never estimated. A failed sub-agent is reported as failed.

## Review verdicts

A reviewing seat starts its reply with exactly `PASS` or `REVISE` and approves or requests changes explicitly, listing blocking items on REVISE. The builder may not review its own work; if building was reassigned, Daybreak moves the review seat. The founder sees **Approve project** after a PASS. Without one, the button reads **Approve anyway**.
