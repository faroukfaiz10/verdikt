---
status: accepted
---

# 0005 — oRPC carries the contract between the UI and the host

The web UI talks to `packages/host`, a Nest application context in an Electron `utilityProcess`, over a `MessagePort` the main process hands the page. The calls are typed end to end with oRPC, not tRPC, which is older and more widely used, for three reasons:

- **The contract stands on its own.** `packages/sdk` declares each procedure with `oc` (input, output, errors) and the host implements it with `implement`. The UI depends on the contract only, never on host code. tRPC derives the client's types from the server's router, so the UI would import the host's types, and through them its Nest and core dependencies.
- **The transport is a `MessagePort`.** oRPC ships `RPCHandler` for `@orpc/server/message-port` and an `RPCLink` for the client side. tRPC has no official adapter for it; the community `electron-trpc` goes through Electron IPC instead.
- **The same contract can serve HTTP later.** oRPC can expose a contract over HTTP and generate its OpenAPI document, which the organisation server and `@verdikt-sh/cli` may need, without a second definition.

The cost is a smaller ecosystem and community than tRPC's, and oRPC v2, in beta, drops `.route`, `.prefix` and `.tag`, which `no-restricted-properties` in `packages/sdk/.oxlintrc.json` already forbids so the upgrade stays small.
