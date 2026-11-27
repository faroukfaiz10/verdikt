export const MEMBER_DOCUMENT_COPIES = Symbol("MEMBER_DOCUMENT_COPIES");

export interface MemberDocumentCopyPlace {
  orgId: string;
  taskId: string;
  file: string;
}

export interface MemberDocumentCopyTask {
  orgId: string;
  taskId: string;
}

export interface MemberDocumentCopiesPort {
  read(place: MemberDocumentCopyPlace): Promise<Uint8Array | null>;
  write(place: MemberDocumentCopyPlace, bytes: Uint8Array): Promise<void>;
  pathOf(place: MemberDocumentCopyPlace): Promise<string | null>;
  remove(place: MemberDocumentCopyPlace): Promise<void>;
  removeTask(task: MemberDocumentCopyTask): Promise<void>;
  kept(): Promise<MemberDocumentCopyTask[]>;
}
