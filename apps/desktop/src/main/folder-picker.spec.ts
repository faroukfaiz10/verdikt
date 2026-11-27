import { describe, expect, it, vi } from "vitest";

import { FolderPicker, type OpenDialogResult } from "./folder-picker.js";

function pickerAnswering(showOpenDialog: () => Promise<OpenDialogResult>): {
  picker: FolderPicker;
  error: ReturnType<typeof vi.fn>;
} {
  const error = vi.fn();
  return {
    picker: new FolderPicker({ showOpenDialog, logger: { error } }),
    error,
  };
}

describe("FolderPicker", () => {
  it("gives the folder the user picked", async () => {
    const { picker } = pickerAnswering(() =>
      Promise.resolve({ canceled: false, filePaths: ["/code/platform"] }),
    );

    await expect(picker.pick()).resolves.toBe("/code/platform");
  });

  it("gives null when the user cancels, or picks nothing", async () => {
    const answers: OpenDialogResult[] = [
      { canceled: true, filePaths: ["/code/platform"] },
      { canceled: false, filePaths: [] },
    ];
    const { picker } = pickerAnswering(() =>
      Promise.resolve(answers.shift() ?? { canceled: true, filePaths: [] }),
    );

    await expect(picker.pick()).resolves.toBeNull();
    await expect(picker.pick()).resolves.toBeNull();
  });

  it("opens one dialog at a time, and gives null to a pick asked while one is open", async () => {
    const dialog = Promise.withResolvers<OpenDialogResult>();
    const showOpenDialog = vi.fn(() => dialog.promise);
    const { picker } = pickerAnswering(showOpenDialog);

    const first = picker.pick();
    const second = picker.pick();
    dialog.resolve({ canceled: false, filePaths: ["/code/a"] });

    await expect(second).resolves.toBeNull();
    await expect(first).resolves.toBe("/code/a");
    expect(showOpenDialog).toHaveBeenCalledOnce();
  });

  it("opens a dialog again once the last one closed, even when it failed, and logs the failure", async () => {
    const answers = [
      () => Promise.reject(new Error("no window")),
      () => Promise.resolve({ canceled: false, filePaths: ["/code/b"] }),
    ];
    const { picker, error } = pickerAnswering(
      () => answers.shift()?.() ?? Promise.reject(new Error("none")),
    );

    await expect(picker.pick()).resolves.toBeNull();
    await expect(picker.pick()).resolves.toBe("/code/b");
    expect(error).toHaveBeenCalledWith("the folder dialog failed", {
      err: expect.any(Error),
    });
  });
});
