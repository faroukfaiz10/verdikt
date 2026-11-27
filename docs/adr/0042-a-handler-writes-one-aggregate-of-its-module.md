---
status: accepted
---

# 0042 — A handler writes one aggregate of its module, and a service it calls keeps its own writes

ADR-0018 says a command writes one aggregate, through one repository. `verdikt-persistence/handler-writes-one-repository` holds it for the repositories a handler injects, and says nothing of the services of other modules it calls. `CreateTaskCommandHandler` already saves its task and has `WorktreeService` write a worktree and `PreferenceService` a preference. The scripts of a task meet the same case twice: trusting a script has `TrustService` keep the approved version, then runs the script, which writes its run; running a script has `PortService` claim the task's port range, then writes the run.

**This ADR states the rule those handlers follow, and changes only how ADR-0018 is read across modules.** A command handler, or the service of its module it delegates to, writes the aggregates of its own module through its own repositories. When it calls the exported service of another module, what that service writes is that module's write, in that module's transaction, and the handler never holds it in a transaction of its own. This is allowed only when each write is right on its own, so that nothing must land together: a port range claimed twice is the same range, and an approval kept without the run that followed leaves a run that Run again starts without asking. When two writes must land together, they belong to one module and one repository method, as ADR-0018 says.

No transaction crosses two modules, and no lint changes.

Rejected: publishing an event after each write and letting the other module write on it, which leaves no answer to give the page in the same call and does not cover a port range missing after the host stopped between the two writes; and one repository method across the tables of three modules, which `verdikt-persistence/module-imports-only-its-tables` refuses for good reason.
