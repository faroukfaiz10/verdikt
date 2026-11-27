import type { FolderPickerPort } from "@repo/core/modules/repo/adapters/folder-picker/folder-picker.port";

export type PickFolder = () => Promise<string | null>;

export class DelegatedFolderPickerAdapter implements FolderPickerPort {
  public constructor(private readonly pickFolder: PickFolder) {}

  public async pick(): Promise<string | null> {
    return this.pickFolder();
  }
}
