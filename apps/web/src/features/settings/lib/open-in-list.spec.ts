import type { CustomCommandItem, OpenInAppItem, OpenInItem } from "@repo/sdk";
import { describe, expect, it } from "vitest";

import {
  applyOpenInChange,
  type OpenInChange,
  readCommandDraft,
  undoOpenInChange,
} from "~/features/settings/lib/open-in-list";

const ZED: OpenInAppItem = {
  id: "zed",
  kind: "editor",
  name: "Zed",
  hidden: false,
};
const FINDER: OpenInAppItem = {
  id: "finder",
  kind: "finder",
  name: "Finder",
  hidden: false,
};
const TERMINAL: OpenInAppItem = {
  id: "terminal",
  kind: "terminal",
  name: "Terminal",
  hidden: false,
};
const TMUX: CustomCommandItem = {
  id: "c1",
  kind: "command",
  name: "tmux window",
  command: "tmux new-window -c {path}",
};
const LAZYGIT: CustomCommandItem = {
  id: "c2",
  kind: "command",
  name: "Lazygit",
  command: "lazygit -p {path}",
};

function ids(items: OpenInItem[]): string[] {
  return items.map((item) => item.id);
}

function applyAll(items: OpenInItem[], changes: OpenInChange[]): OpenInItem[] {
  return changes.reduce(
    (current, change) => applyOpenInChange(current, change),
    items,
  );
}

describe("readCommandDraft", () => {
  it("trims the name and the command", () => {
    expect(
      readCommandDraft({ name: " Lazygit ", command: " lazygit -p {path} " }),
    ).toEqual({ name: "Lazygit", command: "lazygit -p {path}" });
  });

  it("reads nothing while the name or the command is blank", () => {
    expect(readCommandDraft({ name: " ", command: "lazygit" })).toBeNull();
    expect(readCommandDraft({ name: "Lazygit", command: "" })).toBeNull();
  });
});

describe("applyOpenInChange", () => {
  it("puts the list in the order given, and keeps an item the order lacks at the end", () => {
    expect(
      ids(
        applyOpenInChange([ZED, FINDER, TMUX], {
          kind: "reorder",
          order: ["c1", "zed"],
        }),
      ),
    ).toEqual(["c1", "zed", "finder"]);
  });

  it("hides a shown app, and shows it again", () => {
    const hide: OpenInChange = { kind: "toggle-hidden", id: "finder" };
    const hidden = applyOpenInChange([ZED, FINDER], hide);

    expect(hidden[1]).toEqual({ ...FINDER, hidden: true });
    expect(applyOpenInChange(hidden, hide)[1]).toEqual(FINDER);
  });

  it("adds a custom command at the end", () => {
    expect(applyOpenInChange([ZED], { kind: "add", command: LAZYGIT })).toEqual(
      [ZED, LAZYGIT],
    );
  });

  it("renames a custom command and changes its command, in place", () => {
    const edited = { ...TMUX, name: "tmux pane" };

    expect(
      applyOpenInChange([TMUX, ZED], { kind: "edit", command: edited }),
    ).toEqual([edited, ZED]);
  });

  it("removes a custom command and never an app", () => {
    expect(
      ids(applyOpenInChange([ZED, TMUX], { kind: "remove", id: "c1" })),
    ).toEqual(["zed"]);
    expect(
      ids(applyOpenInChange([ZED, TMUX], { kind: "remove", id: "zed" })),
    ).toEqual(["zed", "c1"]);
  });

  it("puts a removed command back at the place it had", () => {
    expect(
      ids(
        applyOpenInChange([ZED, FINDER], {
          kind: "restore",
          command: TMUX,
          at: 1,
        }),
      ),
    ).toEqual(["zed", "c1", "finder"]);
  });

  it("puts a removed command back into the list as it is now, keeping the changes made since", () => {
    const removed = applyOpenInChange([ZED, TMUX, FINDER, TERMINAL], {
      kind: "remove",
      id: "c1",
    });
    const since = applyAll(removed, [
      { kind: "reorder", order: ["terminal", "zed", "finder"] },
      { kind: "toggle-hidden", id: "finder" },
      { kind: "add", command: LAZYGIT },
    ]);

    expect(
      applyOpenInChange(since, { kind: "restore", command: TMUX, at: 1 }),
    ).toEqual([TERMINAL, TMUX, ZED, { ...FINDER, hidden: true }, LAZYGIT]);
  });

  it("puts a removed command back last when the list has grown shorter than its place", () => {
    expect(
      ids(applyOpenInChange([ZED], { kind: "restore", command: TMUX, at: 3 })),
    ).toEqual(["zed", "c1"]);
  });

  it("puts a command back only once", () => {
    expect(
      applyOpenInChange([ZED, TMUX], { kind: "restore", command: TMUX, at: 0 }),
    ).toEqual([ZED, TMUX]);
  });

  it("keeps two quick changes, each applied to the list the one before left", () => {
    expect(
      applyAll(
        [ZED, FINDER],
        [
          { kind: "toggle-hidden", id: "finder" },
          { kind: "add", command: TMUX },
          { kind: "reorder", order: ["c1", "zed", "finder"] },
        ],
      ),
    ).toEqual([TMUX, ZED, { ...FINDER, hidden: true }]);
  });
});

describe("undoOpenInChange", () => {
  const BEFORE: OpenInItem[] = [ZED, TMUX, FINDER];

  it.each<[string, OpenInChange]>([
    ["a reorder", { kind: "reorder", order: ["finder", "c1", "zed"] }],
    ["a hidden app", { kind: "toggle-hidden", id: "finder" }],
    ["an added command", { kind: "add", command: LAZYGIT }],
    ["an edited command", { kind: "edit", command: { ...TMUX, name: "x" } }],
    ["a removed command", { kind: "remove", id: "c1" }],
    ["a command put back", { kind: "restore", command: LAZYGIT, at: 1 }],
  ])("takes back %s and only it", (_case, change) => {
    const later: OpenInChange = { kind: "toggle-hidden", id: "zed" };
    const changed = applyAll(BEFORE, [change, later]);

    expect(undoOpenInChange(changed, { change, before: BEFORE })).toEqual(
      applyOpenInChange(BEFORE, later),
    );
  });
});
