import { describe, expect, it } from "vitest";

import {
  buildIdOf,
  isZippedFile,
  mapsProblems,
  mapsZipName,
} from "./source-maps.js";

const COMPLETE = [
  "build-info.json",
  "host/host.mjs",
  "host/host.mjs.map",
  "host/main.mjs",
  "host/main.mjs.map",
  "main/main.mjs",
  "main/main.mjs.map",
  "preload/preload.cjs",
  "preload/preload.cjs.map",
  "web/assets/index-1.js",
  "web/assets/index-1.js.map",
];

function changingUnlessBundle(file: string): Buffer {
  return Buffer.from(file.endsWith(".mjs") ? "same" : String(Math.random()));
}

describe("the maps zip of a build", () => {
  it("names the version and the commit", () => {
    expect(
      mapsZipName({
        version: "1.2.3",
        commit: "abcdef1234567890",
        dirty: false,
      }),
    ).toBe("verdikt-maps-1.2.3-abcdef123456.zip");
  });

  it("does not overwrite a clean build's zip with a modified one", () => {
    expect(
      mapsZipName({
        version: "1.2.3",
        commit: "abcdef1234567890",
        dirty: true,
      }),
    ).toBe("verdikt-maps-1.2.3-abcdef123456-dirty.zip");
  });

  it.each([
    ["host/main.mjs", true],
    ["host/main.mjs.map", true],
    ["build-info.json", true],
    ["web/index.html", false],
    ["host/node_modules/koffi/index.js", false],
  ])("for %s, in the zip: %s", (file, zipped) => {
    expect(isZippedFile(file)).toBe(zipped);
  });

  it("gets another build id as soon as a bundle changes", () => {
    const files = ["host/main.mjs", "web/index.html", "host/main.mjs.map"];
    const id = buildIdOf(files, (file) => Buffer.from(file));

    expect(id).toHaveLength(16);
    expect(id).toBe(buildIdOf(files.toReversed(), (file) => Buffer.from(file)));
    expect(id).not.toBe(buildIdOf(files, () => Buffer.from("changed")));
  });

  it("leaves what is not a bundle out of the build id", () => {
    expect(
      buildIdOf(
        ["a.mjs", "a.mjs.map", "build-info.json"],
        changingUnlessBundle,
      ),
    ).toBe(
      buildIdOf(
        ["a.mjs", "a.mjs.map", "build-info.json"],
        changingUnlessBundle,
      ),
    );
  });

  it("accepts a complete build", () => {
    expect(mapsProblems(COMPLETE, () => "code")).toEqual([]);
  });

  it.each([
    "host/main.mjs.map",
    "main/main.mjs.map",
    "preload/preload.cjs.map",
    "web/assets/index-1.js.map",
    "build-info.json",
  ])("refuses a build without %s", (missing) => {
    const files = COMPLETE.filter((file) => file !== missing);

    expect(mapsProblems(files, () => "code")).not.toEqual([]);
  });

  it("refuses a map whose bundle is gone", () => {
    const files = COMPLETE.filter((file) => file !== "host/main.mjs");

    expect(mapsProblems(files, () => "code").join()).toContain(
      "host/main.mjs.map has no bundle",
    );
  });

  it("refuses a bundle that points at its map", () => {
    expect(
      mapsProblems(COMPLETE, (file) =>
        file === "host/main.mjs" ? "//# sourceMappingURL=main.mjs.map" : "code",
      ).join(),
    ).toContain("host/main.mjs points at its map");
  });
});
