import { OPEN_IN_APPS } from "@repo/core/modules/open-in/domain/open-in/open-in.catalog";
import { describe, expect, it } from "vitest";

describe("OPEN_IN_APPS", () => {
  it("lists the nine apps of the step, each once, with its bundle identifier", () => {
    expect(OPEN_IN_APPS.map((app) => [app.name, app.bundleId])).toEqual([
      ["Zed", "dev.zed.Zed"],
      ["Cursor", "com.todesktop.230313mzl4w4u92"],
      ["Visual Studio Code", "com.microsoft.VSCode"],
      ["IntelliJ IDEA", "com.jetbrains.intellij"],
      ["WebStorm", "com.jetbrains.WebStorm"],
      ["Finder", "com.apple.finder"],
      ["Terminal", "com.apple.Terminal"],
      ["iTerm2", "com.googlecode.iterm2"],
      ["Ghostty", "com.mitchellh.ghostty"],
    ]);
    expect(new Set(OPEN_IN_APPS.map((app) => app.id)).size).toBe(9);
  });
});
