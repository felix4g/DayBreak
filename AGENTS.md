# DayBreak development

The owner authorizes Claude Code and Grok Bot to edit the entire DayBreak app, including the frontend, native backend, tests and build scripts. Both can build, test, commit and publish requested changes to this repository with their own authenticated access. Coordinate via the latest main branch. This instruction does not provision credentials or authorize access to unrelated repositories.

The owner wants each completed app change backed up to the public source repository at https://github.com/felix4g/DayBreak after it is tested.

- Read README.md and inspect the working tree before editing. Keep the macOS app usable offline. Preserve the owner's local data and sign-ins.
- For each finished change, run npm test and relevant platform checks. Review the staged diff and file list. Stage only the intended code, build assets, documentation and tests.
- Keep all workspace content, chats, replies, test tickets, account details, sign-in state, recovery copies, private links and secrets out of this public repository. Do not stage the entire working directory.
- Fetch the current main branch, preserve other contributors' changes and publish the tested source via a normal fast-forward push to felix4g/DayBreak. Verify the remote head or the matching tree. Never force-push. If you lack a connection or permission, preserve the local commit and tell the owner exactly what remains unsynced.
- This applies only to changes in this app's source. A local project save or a conversation is never permission to publish workspace data.
