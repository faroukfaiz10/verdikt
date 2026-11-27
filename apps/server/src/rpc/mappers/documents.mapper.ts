import {
  DOCUMENT_CONTENT_TYPE,
  type DocumentContent,
  type DocumentUploadInput,
  type TaskDocuments,
} from "@repo/server-contract/documents.contract";

import type { Viewer } from "~/access/viewer";
import { UploadDocumentCommand } from "~/documents/commands/upload-document/upload-document.command";
import type { UploadDocumentResponseDto } from "~/documents/commands/upload-document/upload-document.response.dto";
import { ListTaskDocumentsQuery } from "~/documents/queries/list-task-documents/list-task-documents.query";
import type { ListTaskDocumentsResponseDto } from "~/documents/queries/list-task-documents/list-task-documents.response.dto";
import { ReadDocumentQuery } from "~/documents/queries/read-document/read-document.query";
import type { ReadDocumentResponseDto } from "~/documents/queries/read-document/read-document.response.dto";

export async function toUploadDocumentCommand(
  input: DocumentUploadInput,
): Promise<UploadDocumentCommand> {
  return new UploadDocumentCommand({
    hash: input.query.hash,
    bytes: new Uint8Array(await input.body.arrayBuffer()),
  });
}

export function toUploaded(uploaded: UploadDocumentResponseDto): {
  stored: boolean;
} {
  return { stored: uploaded.stored };
}

export function toListTaskDocumentsQuery(
  input: { taskId: string },
  viewer: Viewer,
): ListTaskDocumentsQuery {
  return new ListTaskDocumentsQuery({
    memberId: viewer.memberId,
    taskId: input.taskId,
  });
}

export function toTaskDocuments(
  listed: ListTaskDocumentsResponseDto,
): TaskDocuments {
  return {
    documents: listed.documents.map((document) => ({
      id: document.id,
      path: document.path,
      contentHash: document.contentHash,
      size: document.size,
      updatedAt: document.updatedAt.toISOString(),
    })),
  };
}

export function toReadDocumentQuery(
  input: { id: string },
  viewer: Viewer,
): ReadDocumentQuery {
  return new ReadDocumentQuery({ memberId: viewer.memberId, id: input.id });
}

export function toDocumentContent(
  read: ReadDocumentResponseDto,
): DocumentContent {
  return {
    headers: {
      "x-content-type-options": "nosniff",
      "cache-control": "no-store",
      "x-verdikt-document-type": read.kind,
    },
    body: new File([Buffer.from(read.bytes)], "document.txt", {
      type: DOCUMENT_CONTENT_TYPE,
    }),
  };
}
