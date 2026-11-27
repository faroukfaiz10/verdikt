import type { MemberDocumentFacts } from "@repo/core/modules/team/domain/board/board.types";

export const MEMBER_DOCUMENT_SOURCE = Symbol("MEMBER_DOCUMENT_SOURCE");

export interface MemberDocumentSourcePort {
  fetch(document: MemberDocumentFacts): Promise<Uint8Array | null>;
}
