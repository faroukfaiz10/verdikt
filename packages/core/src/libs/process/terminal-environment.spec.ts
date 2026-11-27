import { terminalEnvironment } from "@repo/core/libs/process/terminal-environment";
import { describe, expect, it } from "vitest";

describe("terminalEnvironment", () => {
  it("forces what a terminal program reads to pick its colours", () => {
    const env = terminalEnvironment(
      {
        TERM: "dumb",
        COLORTERM: "",
        TERM_PROGRAM: "Apple_Terminal",
        TERM_PROGRAM_VERSION: "1",
        HOME: "/home/me",
      },
      "1.2.3",
    );

    expect(env).toEqual({
      TERM: "xterm-256color",
      COLORTERM: "truecolor",
      TERM_PROGRAM: "Verdikt",
      TERM_PROGRAM_VERSION: "1.2.3",
      LANG: "en_US.UTF-8",
      HOME: "/home/me",
    });
  });

  it("sets LANG only when it is missing", () => {
    expect(terminalEnvironment({ LANG: "fr_FR.UTF-8" }, "1").LANG).toBe(
      "fr_FR.UTF-8",
    );
    expect(terminalEnvironment({ LANG: "" }, "1").LANG).toBe("en_US.UTF-8");
  });

  it("drops NO_COLOR, and FORCE_COLOR or CLICOLOR only when they turn colour off", () => {
    const env = terminalEnvironment(
      { NO_COLOR: "1", FORCE_COLOR: "0", CLICOLOR: "0" },
      "1",
    );

    expect(env).not.toHaveProperty("NO_COLOR");
    expect(env).not.toHaveProperty("FORCE_COLOR");
    expect(env).not.toHaveProperty("CLICOLOR");
    expect(
      terminalEnvironment({ FORCE_COLOR: "1", CLICOLOR: "1" }, "1"),
    ).toMatchObject({ FORCE_COLOR: "1", CLICOLOR: "1" });
  });
});
