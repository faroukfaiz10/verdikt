import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  noticesProblems,
  packageDirsInSources,
  packageNamesInCss,
  readShippedPackage,
  renderNotices,
  type ShippedPackage,
} from "./third-party-notices.js";

const PNPM = "node_modules/.pnpm";

function shipped(name: string, version = "1.0.0"): ShippedPackage {
  return {
    name,
    version,
    license: "MIT",
    texts: [{ file: "LICENSE", text: `text of ${name}\n` }],
  };
}

describe("packageDirsInSources", () => {
  it("finds each package once, scoped or not, and skips our own code", () => {
    expect(
      packageDirsInSources([
        `../../../${PNPM}/zod@4.0.0/node_modules/zod/index.js`,
        `../../${PNPM}/zod@4.0.0/node_modules/zod/core.js`,
        `../${PNPM}/@a+b@1.0.0/node_modules/@a/b/dist/x.js`,
        "../../src/main/main.ts",
      ]),
    ).toEqual([
      `${PNPM}/@a+b@1.0.0/node_modules/@a/b`,
      `${PNPM}/zod@4.0.0/node_modules/zod`,
    ]);
  });

  it("refuses a package it cannot place", () => {
    expect(() =>
      packageDirsInSources(["../node_modules/zod/index.js"]),
    ).toThrow("cannot tell which package");
  });
});

describe("packageNamesInCss", () => {
  it("names the packages a stylesheet imports, not its own files", () => {
    const css = [
      '@import "tailwindcss";',
      '@import "shadcn/tailwind.css";',
      '@import "@fontsource-variable/inter";',
      '@import "./local.css";',
    ].join("\n");
    expect(packageNamesInCss(css)).toEqual([
      "@fontsource-variable/inter",
      "shadcn",
      "tailwindcss",
    ]);
  });
});

describe("readShippedPackage", () => {
  let root = "";

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "notices-"));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  function install(name: string, files: Record<string, string>): string {
    const dir = join(root, name);
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, "package.json"),
      JSON.stringify({ name, version: "1.0.0", license: { type: "MIT" } }),
    );
    for (const [file, text] of Object.entries(files)) {
      writeFileSync(join(dir, file), text);
    }
    return dir;
  }

  it("reads the license and the NOTICE, and no other file", () => {
    const dir = install("apache", {
      "LICENSE.md": "the license",
      NOTICE: "the notice",
      "README.md": "not a license",
    });
    expect(readShippedPackage(dir, root)).toEqual({
      name: "apache",
      version: "1.0.0",
      license: "MIT",
      texts: [
        { file: "LICENSE.md", text: "the license" },
        { file: "NOTICE", text: "the notice" },
      ],
    });
  });

  it("uses the fallback only for a named package without its own text", () => {
    writeFileSync(join(root, "lazy-val.txt"), "fallback");
    const lacking = install("lazy-val", {});
    expect(readShippedPackage(lacking, root).texts).toEqual([
      { file: "lazy-val.txt", text: "fallback" },
    ]);
    const unknown = install("other", {});
    expect(readShippedPackage(unknown, root).texts).toEqual([]);
  });

  it("gives both xterm packages the license of the xterm.js repository they come from", () => {
    writeFileSync(join(root, "xterm.txt"), "xterm.js license");
    for (const name of ["@xterm/headless", "@xterm/addon-serialize"]) {
      expect(readShippedPackage(install(name, {}), root).texts).toEqual([
        { file: "xterm.txt", text: "xterm.js license" },
      ]);
    }
  });

  it("adds the licenses of what a ripgrep binary embeds to the wrapper's own", () => {
    writeFileSync(join(root, "ripgrep.txt"), "ripgrep license");
    writeFileSync(join(root, "pcre2.txt"), "pcre2 license");
    const binary = install("@vscode/ripgrep-darwin-arm64", {
      LICENSE: "wrapper license",
    });
    expect(readShippedPackage(binary, root).texts).toEqual([
      { file: "LICENSE", text: "wrapper license" },
      { file: "ripgrep.txt", text: "ripgrep license" },
      { file: "pcre2.txt", text: "pcre2 license" },
    ]);
    const wrapper = install("@vscode/ripgrep", { LICENSE: "wrapper license" });
    expect(readShippedPackage(wrapper, root).texts).toEqual([
      { file: "LICENSE", text: "wrapper license" },
    ]);
  });
});

describe("noticesProblems", () => {
  it("names a package without a text", () => {
    expect(noticesProblems([{ ...shipped("bare"), texts: [] }], [])).toEqual([
      "bare@1.0.0 has no license text to ship",
    ]);
  });

  it("accepts a font its package accounts for, and names any other", () => {
    expect(
      noticesProblems(
        [shipped("@fontsource-variable/inter")],
        [
          "inter-latin-wght-normal-Dx4kXJAl.woff2",
          "other-latin-Dx4kXJAl.woff2",
        ],
      ),
    ).toEqual(["no package accounts for the font other-latin-Dx4kXJAl.woff2"]);
  });
});

describe("renderNotices", () => {
  it("is sorted and deduplicated, whatever the order it gets", () => {
    const zod = shipped("zod");
    const inter = shipped("@fontsource-variable/inter");
    const forward = renderNotices([zod, inter, zod]);
    expect(forward).toBe(renderNotices([inter, zod]));
    expect(forward.indexOf("@fontsource-variable/inter@1.0.0")).toBeLessThan(
      forward.indexOf("zod@1.0.0"),
    );
    expect(forward.match(/zod@1\.0\.0/g)).toHaveLength(1);
    expect(forward).toContain("License: MIT");
    expect(forward).toContain("text of zod");
  });
});
