import type { BoardCatalogPort } from "@repo/core/modules/team/adapters/board-catalog/board-catalog.port";
import type { MemberDocumentFacts } from "@repo/core/modules/team/domain/board/board.types";
import type { MemberDocumentSourcePort } from "@repo/core/modules/team/services/member-document/member-document-source.port";

export class CatalogMemberDocumentSourceService implements MemberDocumentSourcePort {
  public constructor(private readonly catalog: BoardCatalogPort) {}

  public fetch(document: MemberDocumentFacts): Promise<Uint8Array | null> {
    return Promise.resolve(this.catalog.content(document.contentHash));
  }
}
