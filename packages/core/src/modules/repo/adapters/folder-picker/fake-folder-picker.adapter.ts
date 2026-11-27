import type { FolderPickerPort } from "@repo/core/modules/repo/adapters/folder-picker/folder-picker.port";

export class FakeFolderPickerAdapter implements FolderPickerPort {
  public readonly answers: (string | null)[] = [];

  public picks = 0;

  public answer(folder: string | null): void {
    this.answers.push(folder);
  }

  public pick(): Promise<string | null> {
    this.picks += 1;
    return Promise.resolve(this.answers.shift() ?? null);
  }
}
