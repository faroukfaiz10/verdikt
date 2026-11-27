import { suite } from "../../kit/cases.js";
import { mapperResponseDtoMatchesMapper as rule } from "./mapper-response-dto-matches-mapper.js";

const mappers = "packages/core/src/modules/workspace/mappers";
const file = `${mappers}/worktree/worktree.mapper.ts`;
const mapperImport =
  'import { Mapper } from "@repo/core/libs/ddd/mapper.interface";';

suite(rule, {
  accepts: [
    {
      title:
        "The worktree mapper answers with the DTO from its own mappers folder",
      file,
      source: `${mapperImport}
import { WorktreeResponseDto } from "@repo/core/modules/workspace/mappers/worktree/worktree.response.dto";
export class WorktreeMapper implements Mapper<Worktree, WorktreeRecord, WorktreeResponseDto> {
  toResponse(worktree: Worktree): WorktreeResponseDto { return new WorktreeResponseDto(worktree); }
}`,
    },
    {
      title:
        "The worktree mapper takes its response DTO as a type from next door",
      file,
      source: `${mapperImport}
import type { WorktreeResponseDto } from "./worktree.response.dto";
export class WorktreeMapper implements Mapper<Worktree, WorktreeRecord, WorktreeResponseDto> {
  toResponse(worktree: Worktree): WorktreeResponseDto { return { id: worktree.id }; }
}`,
    },
    {
      title: "The artefact diff snapshot mapper answers with its matching DTO",
      file: `${mappers}/artefact-diff-snapshot/artefact-diff-snapshot.mapper.ts`,
      source: `${mapperImport}
import { ArtefactDiffSnapshotResponseDto } from "@repo/core/modules/workspace/mappers/artefact-diff-snapshot/artefact-diff-snapshot.response.dto";
export class ArtefactDiffSnapshotMapper implements Mapper<Snapshot, SnapshotRecord, ArtefactDiffSnapshotResponseDto> {
  toResponse(snapshot: Snapshot): ArtefactDiffSnapshotResponseDto { return new ArtefactDiffSnapshotResponseDto(snapshot); }
}`,
    },
    {
      title: "The worktree mapper only loads and saves",
      file,
      source: `import { PersistenceMapper } from "@repo/core/libs/ddd/mapper.interface";
export class WorktreeMapper implements PersistenceMapper<Worktree, WorktreeRecord> {
  toDomain(record: WorktreeRecord): Worktree { return new Worktree(record); }
}`,
    },
    {
      title:
        "The worktree branch value mapper answers with a differently named DTO",
      file,
      source: `import { MapperVO } from "@repo/core/libs/ddd/mapper.interface";
export class WorktreeBranchMapper implements MapperVO<WorktreeBranch, BranchView> {
  toResponse(branch: WorktreeBranch): BranchView { return { name: branch.name }; }
}`,
    },
    {
      title: "A worktree formatter with toResponse implements no interface",
      file,
      source: `export class WorktreeFormatter {
  toResponse(worktree: Worktree): string { return worktree.path; }
}`,
    },
    {
      title: "The worktree service implements Mapper with any response",
      file: "packages/core/src/modules/workspace/worktree.service.ts",
      source: `${mapperImport}
export class WorktreeService implements Mapper<Worktree, WorktreeRecord, string> {
  toResponse(worktree: Worktree): string { return worktree.path; }
}`,
    },
  ],
  rejects: [
    {
      title: "The worktree mapper refuses to present and throws",
      file,
      source: `${mapperImport}
export class WorktreeMapper implements Mapper<Worktree, WorktreeRecord, never> {
  toResponse(): never { throw new Error("not exposed"); }
}`,
      problems: [
        {
          says: /WorktreeMapper[\s\S]*WorktreeResponseDto[\s\S]*worktree\.response\.dto\.ts/,
        },
      ],
    },
    {
      title: "The worktree mapper answers with a summary DTO from its own file",
      file,
      source: `${mapperImport}
import { WorktreeSummaryDto } from "./worktree.response.dto";
export class WorktreeMapper implements Mapper<Worktree, WorktreeRecord, WorktreeSummaryDto> {
  toResponse(worktree: Worktree): WorktreeSummaryDto { return { id: worktree.id }; }
}`,
      problems: [
        {
          says: /WorktreeSummaryDto imported from '\.\/worktree\.response\.dto'/,
        },
      ],
    },
    {
      title: "The worktree mapper borrows its DTO from a query folder",
      file,
      source: `${mapperImport}
import { WorktreeResponseDto } from "@repo/core/modules/workspace/queries/list-worktrees/worktree.response.dto";
export class WorktreeMapper implements Mapper<Worktree, WorktreeRecord, WorktreeResponseDto> {
  toResponse(worktree: Worktree): WorktreeResponseDto { return { id: worktree.id }; }
}`,
      problems: 1,
    },
    {
      title:
        "The comment mapper takes its DTO from a differently named file beside it",
      file: `${mappers}/comment/comment.mapper.ts`,
      source: `${mapperImport}
import { CommentResponseDto } from "@repo/core/modules/workspace/mappers/comment/comment-thread.response.dto";
export class CommentMapper implements Mapper<Comment, CommentRecord, CommentResponseDto> {
  toResponse(comment: Comment): CommentResponseDto { return { id: comment.id }; }
}`,
      problems: 1,
    },
    {
      title: "The worktree mapper declares its response type inline",
      file,
      source: `${mapperImport}
type WorktreeResponseDto = { id: string };
export class WorktreeMapper implements Mapper<Worktree, WorktreeRecord, WorktreeResponseDto> {
  toResponse(worktree: Worktree): WorktreeResponseDto { return { id: worktree.id }; }
}`,
      problems: [{ says: /WorktreeResponseDto declared locally/ }],
    },
    {
      title: "The worktree mapper leaves toResponse untyped",
      file,
      source: `${mapperImport}
export class WorktreeMapper implements Mapper<Worktree, WorktreeRecord, unknown> {
  toResponse(worktree: Worktree) { return { id: worktree.id }; }
}`,
      problems: [{ says: /no named response type/ }],
    },
    {
      title: "The worktree mapper answers with a string",
      file,
      source: `${mapperImport}
export class WorktreeMapper implements Mapper<Worktree, WorktreeRecord, string> {
  toResponse(worktree: Worktree): string { return worktree.path; }
}`,
      problems: 1,
    },
    {
      title: "The worktree mapper answers asynchronously with its DTO",
      file,
      source: `${mapperImport}
import { WorktreeResponseDto } from "./worktree.response.dto";
export class WorktreeMapper implements Mapper<Worktree, WorktreeRecord, WorktreeResponseDto> {
  async toResponse(worktree: Worktree): Promise<WorktreeResponseDto> { return { id: worktree.id }; }
}`,
      problems: 1,
    },
    {
      title: "The worktree mapper renames its DTO at import",
      file,
      source: `${mapperImport}
import { WorktreeResponseDto as Dto } from "./worktree.response.dto";
export class WorktreeMapper implements Mapper<Worktree, WorktreeRecord, Dto> {
  toResponse(worktree: Worktree): Dto { return { id: worktree.id }; }
}`,
      problems: 1,
    },
    {
      title: "The worktree mapper pulls its DTO in as a default import",
      file,
      source: `${mapperImport}
import WorktreeResponseDto from "./worktree.response.dto";
export class WorktreeMapper implements Mapper<Worktree, WorktreeRecord, WorktreeResponseDto> {
  toResponse(worktree: Worktree): WorktreeResponseDto { return { id: worktree.id }; }
}`,
      problems: 1,
    },
  ],
});
