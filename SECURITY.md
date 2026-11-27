# Security policy

## Reporting a vulnerability

Please do not report a security vulnerability in a public issue, a discussion or a pull request.

Report it privately through GitHub instead: on the repository's **Security** tab, choose **Report a vulnerability** ([direct link](https://github.com/verdikt-sh/verdikt/security/advisories/new)). Only the maintainers see the report. Say what an attacker can do, the steps or a proof of concept that shows it, and the Verdikt version, desktop app or server, it affects.

We answer within a week, keep you informed while we fix it, and credit you in the advisory once the fix is released, unless you would rather stay anonymous.

## Supported versions

Verdikt has no stable release yet. Fixes land on `main` and ship in the next release of the desktop app and of the server; older releases do not get backports.

## Scope

In scope: the desktop app, the server and its Docker image, and the code in this repository. A vulnerability in a coding agent that Verdikt starts, such as Claude Code, belongs to that agent's vendor.
