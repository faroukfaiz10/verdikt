import { DelegatedFolderPickerAdapter } from "@repo/core/modules/repo/adapters/folder-picker/delegated-folder-picker.adapter";
import { FakeFolderPickerAdapter } from "@repo/core/modules/repo/adapters/folder-picker/fake-folder-picker.adapter";
import type { FolderPickerPort } from "@repo/core/modules/repo/adapters/folder-picker/folder-picker.port";
import { describe, expect, it } from "vitest";

interface Picker {
  port: FolderPickerPort;
  willPick: (folder: string | null) => void;
}

function delegated(): Picker {
  const answers: (string | null)[] = [];
  return {
    port: new DelegatedFolderPickerAdapter(() =>
      Promise.resolve(answers.shift() ?? null),
    ),
    willPick: (folder) => {
      answers.push(folder);
    },
  };
}

function fake(): Picker {
  const port = new FakeFolderPickerAdapter();
  return { port, willPick: (folder) => port.answer(folder) };
}

describe.each([
  ["DelegatedFolderPickerAdapter", delegated],
  ["FakeFolderPickerAdapter", fake],
])("%s", (_name, make) => {
  it("gives the folder the user picked", async () => {
    const { port, willPick } = make();
    willPick("/Users/me/code/platform");

    await expect(port.pick()).resolves.toBe("/Users/me/code/platform");
  });

  it("gives null when the user cancels", async () => {
    const { port, willPick } = make();
    willPick(null);

    await expect(port.pick()).resolves.toBeNull();
  });

  it("asks again on each pick", async () => {
    const { port, willPick } = make();
    willPick("/code/a");
    willPick("/code/b");

    await expect(port.pick()).resolves.toBe("/code/a");
    await expect(port.pick()).resolves.toBe("/code/b");
  });
});
