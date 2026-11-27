import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { shippedDataProblem } from "./user-data-override.js";

describe("shippedDataProblem", () => {
  let root: string;
  let appData: string;

  const problem = (userData: string): string | null =>
    shippedDataProblem({ userData, appData });

  beforeEach(() => {
    root = realpathSync(mkdtempSync(join(tmpdir(), "verdikt-user-data-")));
    appData = join(root, "Application Support");
    mkdirSync(join(appData, "Verdikt"), { recursive: true });
    mkdirSync(join(appData, "Verdikt Beta"));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it.each(["Verdikt", "Verdikt Beta"])("refuses the data of %s", (name) => {
    expect(problem(join(appData, name))).toContain(`is the data of ${name},`);
  });

  it("refuses a subfolder, existing or not", () => {
    mkdirSync(join(appData, "Verdikt", "logs"));

    expect(problem(join(appData, "Verdikt", "logs"))).not.toBeNull();
    expect(problem(join(appData, "Verdikt", "not", "yet"))).not.toBeNull();
  });

  it("is not fooled by a final slash", () => {
    expect(problem(`${join(appData, "Verdikt")}/`)).not.toBeNull();
  });

  it("is not fooled by a ..", () => {
    expect(
      problem(join(appData, "Verdikt-dev") + "/../Verdikt"),
    ).not.toBeNull();
  });

  it("is not fooled by a symbolic link, to the folder or above it", () => {
    symlinkSync(join(appData, "Verdikt"), join(root, "direct"));
    symlinkSync(appData, join(root, "above"));

    expect(problem(join(root, "direct"))).not.toBeNull();
    expect(problem(join(root, "direct", "not-yet"))).not.toBeNull();
    expect(problem(join(root, "above", "Verdikt"))).not.toBeNull();
  });

  it("follows a shipped folder that is itself a link", () => {
    const moved = join(root, "moved");
    mkdirSync(moved);
    rmSync(join(appData, "Verdikt Beta"), { recursive: true });
    symlinkSync(moved, join(appData, "Verdikt Beta"));

    expect(problem(moved)).not.toBeNull();
  });

  it("is not fooled by the case", () => {
    expect(problem(join(appData, "VERDIKT"))).not.toBeNull();
    expect(problem(join(appData, "verdikt beta"))).not.toBeNull();
    expect(problem(join(appData, "VERDIKT", "Logs"))).not.toBeNull();
  });

  it.each(["Verdikt 2", "Verdikt-dev", "Verdikt Test", "Verdikt Beta 2"])(
    "allows %s",
    (name) => {
      expect(problem(join(appData, name))).toBeNull();
    },
  );

  it("allows a folder elsewhere, and a link to one", () => {
    const elsewhere = join(root, "elsewhere");
    mkdirSync(elsewhere);
    symlinkSync(elsewhere, join(root, "link"));

    expect(problem(elsewhere)).toBeNull();
    expect(problem(join(root, "link"))).toBeNull();
  });
});
