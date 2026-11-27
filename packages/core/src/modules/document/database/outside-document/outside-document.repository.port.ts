import type { RepositoryPort } from "@repo/core/libs/ddd/repository.port";
import type { OutsideDocumentAggregate } from "@repo/core/modules/document/domain/outside-document/outside-document.aggregate";

export const OUTSIDE_DOCUMENT_REPOSITORY = Symbol(
  "OUTSIDE_DOCUMENT_REPOSITORY",
);

export interface OutsideDocumentRepositoryPort extends RepositoryPort<OutsideDocumentAggregate> {
  findByTask(taskId: string): Promise<OutsideDocumentAggregate[]>;
}
