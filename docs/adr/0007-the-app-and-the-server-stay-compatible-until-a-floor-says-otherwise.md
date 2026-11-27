---
status: accepted
---

# 0007 — The app and the server stay compatible until a floor says otherwise

The UI and the host ship together in one app, so their contract can change freely. The desktop app and the self-hosted organisation server do not: an administrator upgrades the server when they choose, and each user updates their app when they choose, so any app can meet any server. Five rules keep that working:

- **The contract only grows.** A change to a contract the server exposes adds a procedure or an optional field. It never removes, renames or narrows what an app or a server already out there relies on, and it never makes an optional field required. A replacement is added beside the old form, both live through the support window, and the old form goes once the floor has passed it.
- **The support window is six months.** A release works with any app or server released in the six months before it. A shim is removed only once the floor has passed it.
- **A feature is gated once, by what the server announces.** The server lists the features it has. An app that needs one the server lacks says so at that one feature, and everything else keeps working. It has no fallback path for an older server, which is the code nobody would ever exercise.
- **A true break raises a floor.** Each side has a protocol number, separate from its release version and raised only by a break. The first thing an app does is ask the server for its release, its protocol, the lowest app protocol it accepts and its features. That procedure never changes. Each side compares the numbers and blocks with a single screen rather than failing call by call, and a network error or a server it cannot read is never reported as a version problem.
- **The newer side names the version to go to.** An old app cannot know what a server released after it became, and an old server cannot know about a newer app, but the newer side always can. A table in the repo, built into both, records at each raised floor the last app release and the last server release of the previous protocol. The server sends the app what it needs from it, and the app reads its own copy.

| What happens                        | What the user sees                                                             |
| ----------------------------------- | ------------------------------------------------------------------------------ |
| The server lacks a feature          | Only that feature says the server must be updated                              |
| The app is below the server's floor | "Update Verdikt", plus the last server release that accepts this app           |
| The server is below the app's floor | "Update the server, or install Verdikt X, the last release that works with it" |

The checks a machine can do live with the contract, and arrived with the server's first route: a committed snapshot of its OpenAPI document, kept fresh, compared in both directions to a frozen baseline with `oasdiff`, and lint on the contract's schemas for what that document cannot show ([ADR-0030](0030-the-server-contract-is-served-as-openapi-routes.md)).

The cost is shims kept for six months, and that a table is written by hand each time a floor rises. Going back is also not free: under [ADR-0002](0002-forward-only-guarded-migrations.md) an older app or server refuses a database a newer one has migrated, so naming a version X only helps once its data is restored from a backup or was never migrated. The screen says so, and updating stays the first thing it proposes.
