---
status: accepted
---

# 0053 — Claude Code reports to a loopback hook receiver opened at the first start

A session's status must follow what Claude Code does, never what its screen shows. Claude Code calls hooks on its own events, and one kind of hook posts JSON to a URL.

**The host listens on `127.0.0.1`, on a port the system picks, from the first start of a session on.** The `session` module owns the hook receiver behind a port, a `node:http` adapter and its fake ([ADR-0016](0016-a-core-module-owns-one-capability-behind-a-public-surface.md), [ADR-0023](0023-a-business-module-is-written-by-hand-and-talks-through-services-and-events.md)). It opens on the first start and stays open until the host stops: a host with no session opens no socket, so its boot budget and the check that the host listens on nothing hold. When it cannot listen, the session starts without hooks: never a failed start because of a status.

**Every start passes the hooks in the single `--settings` JSON, beside the fast mode.** Ten events, with no matcher, each to its own path, `/hook/<Event>`: `UserPromptSubmit`, `PreToolUse`, `PermissionRequest`, `PostToolUse`, `PostToolUseFailure`, `Notification`, `Elicitation`, `Stop`, `StopFailure`, `SessionEnd`. Nothing is written to `~/.claude`. `SessionStart` takes no HTTP hook, so the conversation's id is followed through the `session_id` every report carries: when it changes, after `/clear`, the session resumes the new one.

**Each start gets a token of its own, in the environment, never in the arguments.** 32 random bytes, kept in memory, given to `claude` as `VERDIKT_HOOK_TOKEN`, which Claude Code puts in an `Authorization` header through `allowedEnvVars`: another account of the Mac reads a process's arguments, not its environment. The token is forgotten when the process ends, so a late report of an old `claude` is refused. A report is refused, with an empty answer, when its method is not `POST`, its path not a hook, its body not JSON, its `Host` not the receiver's, when it carries an `Origin` as a browser does, or when its token is unknown; tokens are compared in constant time. The hook's `timeout` is 2 seconds.

**The host numbers each report as it arrives, and answers before it reads anything.** An HTTP hook carries no number, so the receiver gives one per token when the request arrives, and the session ignores a report older than one it applied: a small `PostToolUse` that overtakes a large `PreToolUse` is not undone by it. The empty 200 leaves once the last byte is read, before any parse, status or SQL. A body past 32 MiB is dropped and its event still counts, as does an unreadable one: the event is the path, so a `Stop` too large to read still ends the reply.

Rejected: a `curl` script per hook or a Unix socket, a process per event and a second transport; listening when the host starts, which costs the boot and opens a socket with no session; the token in the URL or in a header of the JSON, which the arguments would show; reading the event from the body, which would hang a transition on a body of several MiB; a `command` hook for `SessionStart`, a second transport for what `session_id` covers.
