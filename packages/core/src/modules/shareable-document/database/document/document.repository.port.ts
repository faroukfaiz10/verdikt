import type { RepositoryPort } from "@repo/core/libs/ddd/repository.port";
import type { DocumentAggregate } from "@repo/core/modules/shareable-document/domain/document/document.aggregate";

export const DOCUMENT_REPOSITORY = Symbol("DOCUMENT_REPOSITORY");

export interface DocumentRepositoryPort extends RepositoryPort<DocumentAggregate> {
  findByTask(taskId: string): Promise<DocumentAggregate[]>;
  findByIds(ids: readonly string[]): Promise<DocumentAggregate[]>;
  saveUnqueued(documents: readonly DocumentAggregate[]): Promise<void>;
}
