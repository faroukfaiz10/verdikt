import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";

import {
  blockedPackages,
  missingLicenseTexts,
  readLicenseReport,
} from "./licenses.mts";

function blockedNames(license: string, name = "some-package"): string[] {
  return blockedPackages({ [license]: [{ name, versions: ["1.0.0"] }] }).map(
    (blocked) => blocked.name,
  );
}

describe("the license list", () => {
  const cases: [
    why: string,
    license: string,
    name?: string | undefined,
    blocked?: boolean,
  ][] = [
    ["an allowed license", "MIT"],
    ["an expression with one allowed term", "GPL-3.0-only OR MIT"],
    ["a parenthesised expression", "(WTFPL OR MIT)"],
    ["a font under its waiver", "OFL-1.1", "@fontsource-variable/inter"],
    ["caniuse-lite under its waiver", "CC-BY-4.0", "caniuse-lite"],
    ["truncate-utf8-bytes under its waiver", "WTFPL", "truncate-utf8-bytes"],
    [
      "the Node.js runtime of devEngines, whose license pnpm reads as Unknown on the CI",
      "Unknown",
      "node",
    ],
    ["a forbidden license", "GPL-3.0-only", undefined, true],
    ["an unknown license", "Unknown", undefined, true],
    [
      "an expression with no allowed term",
      "GPL-2.0 OR SSPL-1.0",
      undefined,
      true,
    ],
    [
      "AND asking for a forbidden license",
      "MIT AND GPL-3.0-only",
      undefined,
      true,
    ],
    [
      "AND around a parenthesised OR",
      "(MIT OR ISC) AND (GPL-3.0-only)",
      undefined,
      true,
    ],
    ["a waiver reached by another package", "OFL-1.1", "some-font", true],
    [
      "a waived package under another license",
      "GPL-3.0-only",
      "caniuse-lite",
      true,
    ],
  ];
  for (const [why, license, name, blocked = false] of cases) {
    test(`${blocked ? "blocks" : "accepts"} ${why}`, () => {
      assert.deepEqual(
        blockedNames(license, name),
        blocked ? [name ?? "some-package"] : [],
      );
    });
  }
});

test("refuses to read a report without node_modules", () => {
  const root = mkdtempSync(join(tmpdir(), "licenses-"));
  try {
    assert.throws(() => readLicenseReport(root), /node_modules is missing/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function write(path: string, text: string): void {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, text);
}

function install(
  dir: string,
  name: string,
  files: Record<string, string>,
  dependencies: Record<string, string> = {},
): void {
  const packageDir = join(dir, "node_modules", name);
  write(
    join(packageDir, "package.json"),
    JSON.stringify({ name, version: "1.0.0", license: "MIT", dependencies }),
  );
  for (const [file, text] of Object.entries(files)) {
    write(join(packageDir, file), text);
  }
}

describe("the license texts the desktop ships", () => {
  let root = "";
  let appDir = "";
  let webDir = "";

  before(() => {
    root = mkdtempSync(join(tmpdir(), "licenses-texts-"));
    appDir = join(root, "apps", "desktop");
    webDir = join(root, "apps", "web");
    write(
      join(appDir, "src", "main", "main.ts"),
      [
        'import { app } from "electron";',
        'import { a } from "bare-main";',
        'import { b } from "with-license/sub";',
        'const updater = await import("lazy-val");',
      ].join("\n"),
    );
    write(
      join(appDir, "src", "main", "main.spec.ts"),
      'import { it } from "test-only";',
    );
    write(join(appDir, "third-party-licenses", "lazy-val.txt"), "fallback");
    install(appDir, "bare-main", { "index.js": "" });
    install(appDir, "with-license", { "index.js": "", LICENSE: "text" });
    install(appDir, "lazy-val", { "index.js": "" });
    install(appDir, "test-only", { "index.js": "" });
    write(
      join(webDir, "package.json"),
      JSON.stringify({
        name: "web",
        dependencies: { "web-dep": "1.0.0", "types-only": "1.0.0" },
      }),
    );
    install(
      webDir,
      "web-dep",
      { "index.js": "", LICENSE: "text" },
      {
        "bare-nested": "1.0.0",
      },
    );
    install(webDir, "bare-nested", { "index.js": "" });
    install(webDir, "types-only", { "index.d.ts": "" });
  });

  after(() => rmSync(root, { recursive: true, force: true }));

  test("names each shipped package without a text, even one reached through another, and accepts a registered fallback", () => {
    assert.deepEqual(missingLicenseTexts(appDir, webDir), [
      "bare-main@1.0.0 has no license text to ship",
      "bare-nested@1.0.0 has no license text to ship",
    ]);
  });
});
