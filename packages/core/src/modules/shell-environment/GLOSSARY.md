# Shell environment

Capability: gives the environment of the user's login shell.

`ShellEnvironmentService` reads it once in the background when the host starts, and the `process` module builds every agent's environment on top of it (ADR-0008).

## Language

**Shell environment**:
The variables the user's login shell sets.
_Avoid_: user env, profile env, dotfiles

**Launch environment**:
The variables the app received when the operating system launched it, which a GUI launch keeps short.
_Avoid_: process env, parent env

**Agent environment**:
The variables a process Verdikt starts receives: the shell environment over the launch environment, with the caller's own on top.
_Avoid_: child env, spawn env

**Read attempt**:
One read of the login shell's variables, kept with its reason when it fails.
_Avoid_: probe, try, fetch
