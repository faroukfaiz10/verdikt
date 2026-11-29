<p align="center">
  <img src="apps/desktop/build/icon.svg" alt="" width="128" height="128" />
</p>

<h1 align="center">Verdikt</h1>

<p align="center"><strong>Agents write. You decide.</strong></p>

<p align="center">
  <a href="https://github.com/verdikt-sh/verdikt/actions/workflows/ci.yml"><img src="https://github.com/verdikt-sh/verdikt/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="https://github.com/verdikt-sh/verdikt/releases"><img src="https://img.shields.io/github/v/release/verdikt-sh/verdikt?include_prereleases&amp;sort=semver" alt="Release" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT" /></a>
</p>

<p align="center">
  <img src="docs/assets/task-view.png" alt="A task in Verdikt: the agent's terminal beside the plan it wrote" width="100%" />
</p>

## What is Verdikt

Verdikt is a desktop app that runs coding agents, starting with Claude Code, on your own Mac. Each task gets its own git worktree, its terminals and its documents: you write the prompt, the agent works, and you read and comment on what it produced before anything ships. A team shares its tasks, documents and comments through a server it hosts itself.

Verdikt is young and moves fast. It runs on macOS today; Linux support is planned.

## Features

- **One worktree per task.** Tasks run side by side on the same repository, each on its own branch, folder and range of ports.
- **Agents in real terminals.** Claude Code runs in a terminal of the app, with its status shown on the task; your own shells sit next to it.
- **Read and comment.** The task's Markdown and HTML documents open in a reader, where you pin comments to passages for the agent or your team.
- **Repository scripts.** Scripts a repository keeps in `.verdikt` run in a task's worktree once you trust them.
- **Archive and restore.** A finished task is archived and its worktree cleaned up; restoring it brings everything back.
- **Shared with your team.** A server your organization hosts syncs tasks, documents and comments between its members, and keeps a copy of their agents' conversations.
- **Built to be fast.** A screen that lags or a click that waits on the network is treated as a bug.

## Download

1. Download `Verdikt-<version>-arm64.dmg` for an Apple Silicon Mac, or `Verdikt-<version>-x64.dmg` for an Intel Mac, from the [Releases](https://github.com/verdikt-sh/verdikt/releases) page, open it and drag Verdikt into Applications.
2. Verdikt is not notarized by Apple yet, so macOS refuses to open it the first time. Open **System Settings → Privacy & Security** and click **Open Anyway**, or run:

   ```sh
   xattr -dr com.apple.quarantine /Applications/Verdikt.app
   ```

`SHA256SUMS.txt` lists the SHA-256 sum of each download. Verdikt does not update itself yet: install a newer release the same way.

To build it from source, see [Development](#development).

## Quick start

1. Open Verdikt and add a git repository of your Mac.
2. Create a task: write what you want done.
3. Turn the task on: Claude Code starts in the task's worktree with your prompt.
4. Read what it wrote, comment, and iterate until you are happy with it.

Verdikt starts the `claude` command installed on your Mac; install and sign in to [Claude Code](https://docs.anthropic.com/en/docs/claude-code/overview) first.

## Self-hosting

A team shares one Verdikt server, a Node service with a Postgres database, run by Docker compose:

```bash
docker compose up --detach --build --wait
```

[`docs/self-hosting.md`](docs/self-hosting.md) covers the settings, the first admin link, backups and updates.

## Documentation

- [`docs/self-hosting.md`](docs/self-hosting.md): run the server for your organization.
- [`CONTRIBUTING.md`](CONTRIBUTING.md): how to report a bug, propose a change and send a pull request.
- [`docs/agents/`](docs/agents/): how the repo is tested and linted, and how its domain is documented.
- [`docs/adr/`](docs/adr/): the architecture decisions, one record each.
- [`AGENTS.md`](AGENTS.md): what a coding agent working on this repo must know.

## Development

Verdikt is TypeScript in one pnpm and turbo monorepo: an Electron app (`apps/desktop`), its interface (`apps/web`), the host that runs agents on your Mac (`packages/host`), a core shared with the server (`packages/core`) and the server (`apps/server`).

```bash
pnpm install   # also installs the git hooks
pnpm dev       # the desktop app, with hot reload
pnpm check     # lint, typecheck and unit tests, as the push hook runs them
```

[`CONTRIBUTING.md`](CONTRIBUTING.md) lists what you need and how a change gets in.

## Community

- Questions and ideas: [GitHub Discussions](https://github.com/verdikt-sh/verdikt/discussions).
- Bugs and feature requests: [GitHub Issues](https://github.com/verdikt-sh/verdikt/issues).
- Security issues: see [`SECURITY.md`](SECURITY.md), never a public issue.

Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE)
