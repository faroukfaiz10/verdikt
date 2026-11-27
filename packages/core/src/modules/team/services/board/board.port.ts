import type {
  BoardMember,
  BoardViewer,
  Card,
  MemberTaskDetail,
} from "@repo/core/modules/team/domain/board/board.types";

export const BOARD = Symbol("BOARD");

export interface BoardCardsQuery {
  viewer: BoardViewer;
  taskIds: readonly string[] | null;
}

export interface BoardTaskQuery {
  viewer: BoardViewer;
  taskId: string;
}

export interface BoardPort {
  members(viewer: BoardViewer): Promise<BoardMember[]>;
  cards(query: BoardCardsQuery): Promise<Card[]>;
  task(query: BoardTaskQuery): Promise<MemberTaskDetail | null>;
}
