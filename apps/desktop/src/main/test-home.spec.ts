import { describe, expect, it } from "vitest";

import { testHomeProblem } from "./test-home.js";

describe("testHomeProblem", () => {
  it("accepts a moved home", () => {
    expect(
      testHomeProblem({ expected: "/tmp/h", home: "/tmp/h", realHome: "/me" }),
    ).toBeNull();
  });

  it("refuses the real home", () => {
    expect(
      testHomeProblem({ expected: "/me", home: "/me", realHome: "/me" }),
    ).toContain("real home");
  });

  it("refuses a HOME that did not reach the process", () => {
    expect(
      testHomeProblem({ expected: "/tmp/h", home: "/me", realHome: "/me" }),
    ).toContain("expected the home");
  });
});
