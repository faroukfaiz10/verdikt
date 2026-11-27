import { describe, expect, it } from "vitest";

import { taskTitleOf } from "./task-title.js";

describe("taskTitleOf", () => {
  it("is the first line of the prompt that is not blank, trimmed", () => {
    expect(taskTitleOf("\n  \n  Fix the login  \nthen the logout")).toBe(
      "Fix the login",
    );
  });

  it("cuts at 120 characters, without splitting a character", () => {
    expect(taskTitleOf("é".repeat(130))).toBe("é".repeat(120));
    expect(taskTitleOf(`${"a".repeat(119)} b`)).toBe("a".repeat(119));
    expect(taskTitleOf("😀".repeat(121))).toBe("😀".repeat(120));
  });

  it("is empty for a blank prompt", () => {
    expect(taskTitleOf(" \n\t")).toBe("");
  });
});
