import type { OpenInApp } from "@repo/core/modules/open-in/domain/open-in/open-in.types";

export const FINDER_ID = "finder";

export const FINDER_APP: OpenInApp = {
  id: FINDER_ID,
  name: "Finder",
  kind: "finder",
  bundleId: "com.apple.finder",
};

export const OPEN_IN_APPS: readonly OpenInApp[] = [
  { id: "zed", name: "Zed", kind: "editor", bundleId: "dev.zed.Zed" },
  {
    id: "cursor",
    name: "Cursor",
    kind: "editor",
    bundleId: "com.todesktop.230313mzl4w4u92",
  },
  {
    id: "vscode",
    name: "Visual Studio Code",
    kind: "editor",
    bundleId: "com.microsoft.VSCode",
  },
  {
    id: "intellij",
    name: "IntelliJ IDEA",
    kind: "editor",
    bundleId: "com.jetbrains.intellij",
  },
  {
    id: "webstorm",
    name: "WebStorm",
    kind: "editor",
    bundleId: "com.jetbrains.WebStorm",
  },
  FINDER_APP,
  {
    id: "terminal",
    name: "Terminal",
    kind: "terminal",
    bundleId: "com.apple.Terminal",
  },
  {
    id: "iterm2",
    name: "iTerm2",
    kind: "terminal",
    bundleId: "com.googlecode.iterm2",
  },
  {
    id: "ghostty",
    name: "Ghostty",
    kind: "terminal",
    bundleId: "com.mitchellh.ghostty",
  },
];
