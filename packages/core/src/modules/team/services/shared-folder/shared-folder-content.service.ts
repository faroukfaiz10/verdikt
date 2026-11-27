import { Injectable } from "@nestjs/common";
import type { MemberTaskDetail } from "@repo/core/modules/team/domain/board/board.types";
import { SharedFolderFilesDomainService } from "@repo/core/modules/team/domain/services/shared-folder-files/shared-folder-files.domain-service";
import { BoardService } from "@repo/core/modules/team/services/board/board.service";
import { MemberDocumentService } from "@repo/core/modules/team/services/member-document/member-document.service";
import type {
  SharedFolderContent,
  SharedFolderFile,
} from "@repo/core/modules/worktree/worktree.service";

@Injectable()
export class SharedFolderContentService {
  public constructor(
    private readonly board: BoardService,
    private readonly documents: MemberDocumentService,
    private readonly files: SharedFolderFilesDomainService,
  ) {}

  public async of(memberTaskId: string): Promise<SharedFolderContent | null> {
    const detail = await this.board.task(memberTaskId);
    return detail === null ? null : this.ofDetail(detail);
  }

  public signatureOf(detail: MemberTaskDetail): string {
    return JSON.stringify(
      detail.documents
        .map(({ path, contentHash }) => [path, contentHash])
        .toSorted(([left = ""], [right = ""]) => left.localeCompare(right)),
    );
  }

  public async ofDetail(
    detail: MemberTaskDetail,
  ): Promise<SharedFolderContent> {
    const copies = await Promise.all(
      detail.documents.map(async (document) => ({
        path: this.files.copyOf(document.path),
        content: await this.documents.bytesOfDocument(document),
      })),
    );
    const files: SharedFolderFile[] = [];
    const kept: string[] = [];
    for (const { path, content } of copies) {
      if (content === null) {
        kept.push(path);
      } else {
        files.push({ path, content });
      }
    }
    return { folder: detail.task.taskId, files, kept };
  }
}
