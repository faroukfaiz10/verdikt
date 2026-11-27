export const OPEN_IN_DISK_PORT = Symbol("OPEN_IN_DISK_PORT");

export interface ResolvedPath {
  real: string;
  kind: "file" | "directory";
}

export interface OpenInDiskPort {
  resolve(path: string): Promise<ResolvedPath | null>;
  shown(path: string): string;
}
