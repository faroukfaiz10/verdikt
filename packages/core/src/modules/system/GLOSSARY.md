# System

Capability: describes the host the page talks to.

`SystemService` answers `GetHostInfoQuery` with what the page shows about the host, and records how long the host took to boot.

## Language

**Host info**:
What the page shows about the host: its versions, its release channel, its platform and how long it took to be ready.
_Avoid_: diagnostics, host details

**Boot time**:
How long the host took from its start to the moment it could answer the page.
_Avoid_: startup time, launch time

**Release channel**:
The line of builds the running app belongs to: stable, beta, test, or dev for an unpackaged build.
_Avoid_: flavour, edition, track
