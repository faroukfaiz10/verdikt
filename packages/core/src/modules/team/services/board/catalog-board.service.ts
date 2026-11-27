import type { BoardCatalogPort } from "@repo/core/modules/team/adapters/board-catalog/board-catalog.port";
import type {
  BoardMember,
  BoardViewer,
  Card,
  MemberTaskDetail,
} from "@repo/core/modules/team/domain/board/board.types";
import type {
  BoardCardsQuery,
  BoardPort,
  BoardTaskQuery,
} from "@repo/core/modules/team/services/board/board.port";

export class CatalogBoardService implements BoardPort {
  public constructor(private readonly catalog: BoardCatalogPort) {}

  public members(viewer: BoardViewer): Promise<BoardMember[]> {
    return Promise.resolve(
      this.catalog.members().map(({ id, name, you }) => ({
        id: you ? viewer.memberId : id,
        name,
        you,
      })),
    );
  }

  public cards({ viewer, taskIds }: BoardCardsQuery): Promise<Card[]> {
    const asked = taskIds === null ? null : new Set(taskIds);
    const you = this.youInCatalog();
    return Promise.resolve(
      this.catalog
        .cards()
        .filter(({ taskId }) => asked === null || asked.has(taskId))
        .map((card) => ({
          ...card,
          memberId: card.memberId === you ? viewer.memberId : card.memberId,
        })),
    );
  }

  public task({
    viewer,
    taskId,
  }: BoardTaskQuery): Promise<MemberTaskDetail | null> {
    const detail = this.catalog.task(taskId);
    if (detail === null) {
      return Promise.resolve(null);
    }
    const you = this.youInCatalog();
    return Promise.resolve({
      ...detail,
      member: {
        ...detail.member,
        id: detail.member.id === you ? viewer.memberId : detail.member.id,
      },
    });
  }

  private youInCatalog(): string | null {
    return this.catalog.members().find(({ you }) => you)?.id ?? null;
  }
}
