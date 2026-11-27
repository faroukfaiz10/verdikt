---
status: accepted
---

# 0030 — The server contract is served as OpenAPI routes

The app and the self-hosted server ship separately, so [ADR-0007](0007-the-app-and-the-server-stay-compatible-until-a-floor-says-otherwise.md) wants their contract to only grow, checked by machine from the first route. The contract the UI and the host share ([ADR-0005](0005-orpc-carries-the-ui-host-contract.md)) speaks oRPC's RPC protocol over a `MessagePort` and forbids `.route`, since the two always ship together.

**The server's contract lives in `@repo/server-contract` and is served as OpenAPI routes.** Each procedure starts from `serverProcedure`, declares who may call it in its metadata (`public`, `member` or a permission), and names its method, path and output. A path takes no parameter, neither `{id}` nor `:id`: what identifies the target goes in the procedure's `.input()`, which the document describes and oasdiff checks. `OpenAPIHandler` from `@orpc/openapi` serves it under `/api/v1`, mounted on Express before Nest's body parsers, and the app calls it through `OpenAPILink`. Errors are declared with their status, such as `SERVER.MIGRATING` (503) and `AUTH.UNAUTHORIZED` (401), so a client reads them as defined errors.

Three checks keep it growing only:

- **A snapshot.** `packages/server-contract/openapi/server.openapi.json` is generated from the contract by `pnpm --filter @repo/server-contract openapi:write`; a spec fails when it is stale, so every contract change shows in review.
- **oasdiff, both ways.** A spec runs oasdiff v1.38.0 from its Docker image, pinned by digest, against the frozen `baseline.openapi.json`: from the baseline to the snapshot, nothing may be removed or narrowed; from the snapshot to the baseline, with `reverse-levels.txt`, a new procedure passes but a new required response field fails, since an older server would not send it. A third case proves the check bites. No service and no paid tool is involved.
- **A lint.** `verdikt-server-contract` refuses `z.strictObject`, `.strict()`, `.transform`, `.refine`, `.superRefine`, `z.any` and `z.custom`, which the document cannot show or which would stop a peer reading a new field, and requires a route and an output on every procedure.

`openapi:freeze` copies the snapshot over the baseline. Before the first public release the baseline may be frozen again, in a commit that says so; after it, only when a floor rises.

The cost is that the server contract depends on `.route`, which oRPC v2 drops from the contract builder: the upgrade to v2 will need its own way to name routes, where the host's contract only has to drop a ban. The server also bundles oRPC's OpenAPI handler, and a route that is not a procedure, such as `/health`, stays out of the document.
