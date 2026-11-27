export const WORKTREE_FILES_PORT = Symbol("WORKTREE_FILES_PORT");

export interface WorktreeFilesInput {
  taskId: string;
  worktree: string;
  slug: string;
  maxFiles: number;
}

export interface WorktreeFileListing {
  files: string[];
  truncated: boolean;
}

export interface WorktreeFilesPort {
  list(input: WorktreeFilesInput): Promise<WorktreeFileListing | null>;
}
