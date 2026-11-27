# Bench

Measures of the packaged app, to follow it version by version. The JSON files are written to be read by agents.

| Command                                       | Does                                                                                                          |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `pnpm --filter desktop package`               | Builds the app the bench launches.                                                                            |
| `pnpm --filter desktop bench`                 | Launches it 10 times after one uncounted launch, writes `results/`, and compares to this Mac's reference.     |
| `pnpm --filter desktop bench --save`          | The same, and the measure becomes the reference. Only a conclusive measure of a clean commit can.             |
| `pnpm --filter desktop bench:compare <A> <B>` | Differences between two versions, then the commits between them.                                              |
| `pnpm --filter desktop bench:leaks`           | Opens and closes the window 20 times. Exits 1 on a steady rise of memory, with a heap snapshot in `results/`. |

## Files

| Folder       | In git | Holds                                                                                                                                    |
| ------------ | ------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `baselines/` | yes    | `<model>.json`, one reference per Mac model (`Mac15,6`), never named after the computer. The first `bench --save` on a model creates it. |
| `releases/`  | yes    | `<version>.json`, the measure of a version, added by `package:dist` and committed after it. None yet.                                    |
| `results/`   | no     | Every run, and the leak reports. `package:dist` looks here for a measure of the current commit.                                          |

`package:dist` and `package:dist:beta` refuse to build from a modified repo, or without a conclusive measure of the current commit. Going over a reference never blocks.

## Format

`formatVersion` is 1. A change to what a field means raises it, and the scripts refuse a version they do not read.

| Field     | Holds                                                                                                 |
| --------- | ----------------------------------------------------------------------------------------------------- |
| `takenAt` | ISO date of the measure.                                                                              |
| `app`     | `version`, `commit`, `dirty`, `buildId` and `channel`, as the measured app logged them.               |
| `machine` | `model`, `platform`, `osVersion`, `arch`, `cores`. No path and no computer name: this repo is public. |
| `runtime` | `electron`, `chrome` and `node` versions.                                                             |
| `verdict` | `status`, `conclusive` or `inconclusive`, and the `reasons`.                                          |
| `trials`  | The raw trials, each with `loadPerCore`, the times below and `memory`.                                |
| `summary` | `median`, `min` and `p90` of each metric. The p90 is the 9th of 10 values.                            |
| `sizes`   | `appBytes`, `asarBytes` and `bundle.<main, preload, host, web>Bytes`.                                 |

| Metric            | Measures                                                                              |
| ----------------- | ------------------------------------------------------------------------------------- |
| `spawnToWindowMs` | From launching the process to the window shown, on the wall clock.                    |
| `windowShownMs`   | The `window-shown` timing of the main log, on main's own clock.                       |
| `hostReadyMs`     | Host ready, on main's clock.                                                          |
| `hostBootMs`      | Host process start to oRPC ready, as the host reports it.                             |
| `memory.<name>Mb` | Working set by process after 5 s at rest: browser, renderer, gpu, host, other, total. |

## Thresholds

- **Over a reference:** above +20% and above a floor: 50 ms, 30 MB, or 1 MB of size. A floor keeps small values out: 20% of 80 ms cannot be told from noise.
- **Inconclusive, noise:** the p90 is over the min by that same test. If trials differ as much as a regression, a regression cannot be seen. The p90 leaves the worst trial out, so one hiccup does not void a run.
- **Inconclusive, load:** one-minute load above 0.5 per core before a trial. On a Mac17,9, from 0.6 the host took about 300 ms to be ready instead of 186 ms.
- **Leaks:** the first cycle is left out. A steady rise is at least 70% of steps upward and a slope above 50 KB per cycle for main's heap after a forced GC, or 500 KB per cycle for the host's working set, which no GC can settle.

## What it does not measure

It measures the test build, with its inspect flags and test agents seam, launched through Playwright with `VERDIKT_SHELL_ENV=skip`, not the shipped build. `getAppMetrics` should not see the agents, which are not Electron's children: this is deduced, there are no agents to measure yet.

## How an agent uses it

Run `bench:compare <A> <B>`, then read the raw trials in `releases/<A>.json` and `releases/<B>.json`. Take a change as real only if it is flagged `OVER`, then look for its cause among the listed commits. `INCONCLUSIVE` means nothing can be concluded: say so rather than reading the numbers.
