# Daybreak sync

Each optional synced route uses a separate, owner-selected directory. Only the two specifically named subfolders are linked by the combined Drive chooser. The app remembers them locally. Grant the minimum necessary access in the provider apps and keep Drive sharing restricted. Removing a connection in Daybreak does not revoke a provider's existing permissions.

## Request and reply

For each request the native app writes a UTF-8 file named with a random 28-character lowercase hex identifier followed by .task.md. The agent should write one complete UTF-8 plain-text reply with the same identifier followed by .reply.md in the same folder. Do not create a Google Doc or add a .txt suffix. Use an atomic rename when possible. Daybreak waits for a stable reply across checks, limits it to 64,000 characters and rejects symlinks. Leave the app open during runs. Resetting an assignment or ending a round cannot withdraw a request already written or sent.

A folder test asks for a unique phrase. The app also recognizes the initial Daybreak connection test in a newly linked folder. No project content is used for that check. A matching phrase proves that someone with access can read and write the file. It does not authenticate that writer. Test and work files remain in the folders until removed by the owner.

## Token counts

When a sync client has authoritative counts, it can put this optional first line before the answer.

    <!-- daybreak-usage {"input_tokens":120,"output_tokens":48,"total_tokens":168} -->

Replace the sample values with provider data. Omit the line if unavailable. Daybreak does not estimate tokens from reply length. App handoffs can record user-supplied counts on the project reply form. The ledger tracks reported usage rather than remaining plan capacity. Claude cache writes and reads are counted with its ordinary input. Codex cached tokens are already included in input. The demo, imports, failed calls and external activity are excluded.

## Optional developer routes

The native app can use separate developer API access when explicitly configured via its launch environment. DAYBREAK_MODEL_APIS must be 1 and the matching XAI_API_KEY or MODEL_API_KEY must be available. Model overrides are DAYBREAK_GROK_MODEL and DAYBREAK_MUSE_MODEL. These are optional alternative model routes with possible fees, not consumer Grok Bot or Muse sign-ins. Do not enable them to use a consumer subscription. Never put credentials in a brief, folder, chat, script or source file.
