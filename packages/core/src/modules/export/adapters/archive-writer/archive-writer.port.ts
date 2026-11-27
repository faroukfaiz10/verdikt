export const ARCHIVE_WRITER_PORT = Symbol("ARCHIVE_WRITER_PORT");

export interface ArchiveEntry {
  path: string;
  bytes: Uint8Array;
}

export interface WrittenArchive {
  name: string;
  shownPath: string;
}

export interface ArchiveWriting {
  add(entry: ArchiveEntry): Promise<void>;
  close(): Promise<WrittenArchive>;
  abort(): Promise<void>;
}

export interface ArchiveWriterPort {
  open(name: string): Promise<ArchiveWriting>;
  locate(name: string): Promise<string | null>;
}
