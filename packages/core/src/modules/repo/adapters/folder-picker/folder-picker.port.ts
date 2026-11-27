export const FOLDER_PICKER_PORT = Symbol("FOLDER_PICKER_PORT");

export interface FolderPickerPort {
  pick(): Promise<string | null>;
}
