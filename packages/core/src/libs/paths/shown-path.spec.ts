import { shownPath } from "@repo/core/libs/paths/shown-path";
import { describe, expect, it } from "vitest";

const HOME = "/Users/someone";

describe("shownPath", () => {
  it("shows a path under the home folder from ~", () => {
    expect(
      shownPath({ path: `${HOME}/Verdikt/worktrees/fix`, home: HOME }),
    ).toBe("~/Verdikt/worktrees/fix");
  });

  it("shows the home folder itself as ~", () => {
    expect(shownPath({ path: HOME, home: HOME })).toBe("~");
  });

  it("keeps a path outside the home folder whole", () => {
    expect(shownPath({ path: "/opt/work/fix", home: HOME })).toBe(
      "/opt/work/fix",
    );
  });

  it("keeps whole a path that only starts with the home folder's name", () => {
    expect(shownPath({ path: `${HOME}-old/fix`, home: HOME })).toBe(
      `${HOME}-old/fix`,
    );
  });
});
