import type {
  Card,
  MemberTaskDetail,
} from "@repo/core/modules/team/domain/board/board.types";

export const BOARD_CATALOG_PORT = Symbol("BOARD_CATALOG_PORT");

export interface CatalogMember {
  id: string;
  name: string;
  you: boolean;
}

export interface BoardCatalogPort {
  members(): CatalogMember[];
  cards(): Card[];
  task(taskId: string): MemberTaskDetail | null;
  content(contentHash: string): Uint8Array | null;
}
