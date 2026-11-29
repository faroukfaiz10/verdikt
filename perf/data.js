window.BENCHMARK_DATA = {
  "lastUpdate": 1795950689924,
  "repoUrl": "https://github.com/verdikt-sh/verdikt",
  "entries": {
    "Verdikt": [
      {
        "commit": {
          "author": {
            "email": "44836297+gaspardmoindrot@users.noreply.github.com",
            "name": "gaspardmoindrot",
            "username": "gaspardmoindrot"
          },
          "committer": {
            "email": "44836297+gaspardmoindrot@users.noreply.github.com",
            "name": "gaspardmoindrot",
            "username": "gaspardmoindrot"
          },
          "distinct": true,
          "id": "addf3470c55ec85bb980a25ce4fff3d4685f88b0",
          "message": "fix(ci): name pnpm's version in devEngines so the CI's pnpm setup accepts it\n\npnpm/setup refuses a `devEngines.packageManager` that names pnpm without a\nversion, so every CI job failed at its first step. The version is the one\n`packageManager` pins, and `onFail: download` lets a contributor's pnpm\nswitch to it instead of refusing to run.\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>",
          "timestamp": "2026-11-29T11:52:13+01:00",
          "tree_id": "a9bb735bffdeac5589785c8fa4704fe48a4f63c2",
          "url": "https://github.com/verdikt-sh/verdikt/commit/addf3470c55ec85bb980a25ce4fff3d4685f88b0"
        },
        "date": 1795950689506,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "initial JS (gzip)",
            "value": 225560,
            "unit": "bytes"
          },
          {
            "name": "initial CSS (gzip)",
            "value": 19906,
            "unit": "bytes"
          }
        ]
      }
    ]
  }
}