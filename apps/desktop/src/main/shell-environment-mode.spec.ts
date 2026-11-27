import { describe, expect, it } from "vitest";

import { shellEnvironmentMode } from "./shell-environment-mode.js";

describe("shellEnvironmentMode", () => {
  it("reads the shell when launched outside a terminal", () => {
    expect(
      shellEnvironmentMode({
        requested: undefined,
        platform: "darwin",
        fromTerminal: false,
      }),
    ).toBe("read");
  });

  it("keeps the PATH of a terminal", () => {
    expect(
      shellEnvironmentMode({
        requested: undefined,
        platform: "darwin",
        fromTerminal: true,
      }),
    ).toBe("skip");
  });

  it("keeps the PATH when pnpm dev or a test asks to", () => {
    expect(
      shellEnvironmentMode({
        requested: "skip",
        platform: "darwin",
        fromTerminal: false,
      }),
    ).toBe("skip");
  });

  it("has no login shell to read on Windows", () => {
    expect(
      shellEnvironmentMode({
        requested: undefined,
        platform: "win32",
        fromTerminal: false,
      }),
    ).toBe("skip");
  });
});
