# DayBreak

Office for a four-person AI team on macOS 13 or newer. This repository is a development checkpoint. The native backend is in [macos/Daybreak.m](macos/Daybreak.m). The UI, office scene and assignment logic live in [ui](ui). The desktop app loads its resources locally in WebKit.

## Continue with Claude Code

Open this folder in Claude Code and ask it to follow [HANDOFF.md](HANDOFF.md), or open **Continue-with-Claude.command** on your Mac. The launcher opens an interactive Claude Code session in this folder with the assignment supplied. Review the source and approve workspace access only if you trust it. Claude may prompt for its own login. No project data, credentials or provider balances are included in the repository.

## Development

Use Node.js 22 or later with npm. The native build requires macOS with Xcode Command Line Tools.

    npm ci
    npm test
    npm run mac

The last command creates a universal app at `build/Daybreak.app` and an ad hoc signed ZIP in `build/`. It does not install or notarize the app. UI tests run with a mock message bridge and do not use any provider account.

## Workflows

Claude Code plans and reviews. Grok Bot researches and Muse designs in parallel. Codex CLI receives the combined work and produces the deliverable. The founder approves it. Sample mode uses scripted responses. Claude Code and Codex use separate local installations. Grok Bot and Muse currently require app handoffs or separate folders that the agents can access. Optional model API access is separately configured and may incur charges. A folder selection alone cannot prove that a particular account replied.

The macOS application stores projects under ~/Library/Application Support/Daybreak. Keep this folder, exported projects, sync folders and secrets outside the source tree. The UI bundle includes the third-party notices in [ui/credits.txt](ui/credits.txt).
