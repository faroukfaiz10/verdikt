---
status: accepted
---

# 0151 — The checks that need no macOS run on Linux

ADR-0115 ran the CI on macOS, the only platform the app shipped on, and ADR-0116 kept on Linux only the tests that need Docker. macOS runners are far fewer than Linux ones and often busy, so a pull request waited in the queue for a lint, a typecheck and unit tests that never needed macOS. Once the app builds and its unit tests pass on Linux, nothing ties them to a Mac.

**Lint, typecheck and the unit tests run on Linux.** The `lint and typecheck` and `unit tests` jobs run on an ubuntu runner, with the same commands as before. The unit tests that read the real machine, such as git on disk, the process table or the shell, run against Linux's, and say so where the two differ: a branch whose name differs only by case clashes only on a disk that folds case, as macOS's does, and a root that exits before the table could date it is dated a second early, since Linux gives a start time from a boot time rounded down to the second. The end-to-end core and the performance job stay on macOS until the app runs there end to end.

This replaces, in ADR-0115's "The CI runs on macOS", the lint, the typecheck and the unit tests, and in ADR-0116's "The tests that need Docker run on Linux, the app's tests on macOS", the same three; both stay accepted for the rest.

Rejected: running the three on both platforms, which doubles the minutes for checks that rarely tell the platforms apart and keeps the wait for a macOS runner; and moving them before the unit tests passed on Linux, which would have turned the CI red for every pull request.
