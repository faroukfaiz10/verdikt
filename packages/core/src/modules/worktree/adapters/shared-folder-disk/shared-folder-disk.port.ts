export const SHARED_FOLDER_DISK_PORT = Symbol("SHARED_FOLDER_DISK_PORT");

export const SHARED_FOLDER_ROOT = ".verdikt/shared";

export const SHARED_FOLDER_IGNORE = { name: ".gitignore", text: "*\n" };

export interface SharedFolderFile {
  path: string;
  content: Uint8Array;
}

export interface SharedFolderContent {
  folder: string;
  files: SharedFolderFile[];
  kept: string[];
}

export interface SharedFolderWritten {
  written: number;
  removed: number;
}

export interface SharedFolderWriteInput {
  worktreePath: string;
  content: SharedFolderContent;
}

export interface SharedFolderDiskPort {
  write(input: SharedFolderWriteInput): Promise<SharedFolderWritten>;
}
