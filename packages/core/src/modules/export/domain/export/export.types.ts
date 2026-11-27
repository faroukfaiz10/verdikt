export interface Exported {
  name: string;
  shownPath: string;
}

export interface ExportTaskSource {
  title: string;
  repoName: string;
  branch: string | null;
  state: string;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ExportCommentSource {
  author: { name: string };
  body: string;
  createdAt: Date;
  editedAt: Date | null;
  deleted: boolean;
}

export interface ExportThreadSource {
  path: string;
  anchor: { exact: string };
  createdAt: Date;
  resolvedAt: Date | null;
  comments: ExportCommentSource[];
}

export interface ExportedDocument {
  file: string;
  size: number;
  sha256: string;
}

export interface ExportTaskEntry {
  folder: string;
  task: ExportTaskSource;
  files: ReadonlyMap<string, string>;
  documents: ExportedDocument[];
  threads: ExportThreadSource[];
}

export interface ExportedComment {
  author: string;
  body: string;
  createdAt: string;
  editedAt: string | null;
}

export interface ExportedThread {
  file: string | null;
  anchor: string;
  createdAt: string;
  resolvedAt: string | null;
  comments: ExportedComment[];
}

export interface ExportedTask {
  folder: string;
  title: string;
  repo: string;
  branch: string | null;
  state: string;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  documents: ExportedDocument[];
  threads: ExportedThread[];
}

export interface ExportManifest {
  version: 1;
  exportedAt: string;
  tasks: ExportedTask[];
}
