export type DocumentKind = "markdown" | "html";

export const KINDS_BY_EXTENSION: ReadonlyMap<string, DocumentKind> = new Map([
  [".md", "markdown"],
  [".html", "html"],
]);

export interface DocumentHead {
  name: string;
  path: string;
  head: string;
  modifiedAt: Date;
  addedAt: Date | null;
  initialPrompt: boolean;
}

export interface DocumentReading {
  kind: DocumentKind;
  title: string;
  excerpt: string;
}

export interface Document {
  name: string;
  path: string;
  kind: DocumentKind;
  title: string;
  excerpt: string;
  modifiedAt: Date;
  addedAt: Date | null;
  initialPrompt: boolean;
}

export interface DocumentOffer {
  path: string;
  modifiedAt: Date;
}

export type FileKind = "markdown" | "html" | "text" | "other";

export type DocumentSaveArgs = {
  id: string;
  visibility: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  taskId: string;
  path: string;
  contentHash: string;
  size: number;
};

export type DocumentUploadKind = "displayed" | "markdown" | "html";

export type DocumentUploadScope = { orgId: string; since: Date | null };

export type DocumentPageInput = DocumentUploadScope & {
  kind: DocumentUploadKind;
  after: { updatedAt: Date; id: string } | null;
  limit: number;
};

export type DocumentOutboxEntry = { args: DocumentSaveArgs; revision: number };

export type DocumentSent = { id: string; revision: number };

export interface DocumentReadInput {
  taskId: string;
  path: string;
}
