import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { MemberDocumentPathQuery } from "@repo/core/modules/team/queries/member-document-path/member-document-path.query";
import { ReadMemberDocumentQuery } from "@repo/core/modules/team/queries/read-member-document/read-member-document.query";
import {
  bootTeam,
  connectTeam,
  holdBackgroundCopies,
  pullTheirs,
  scriptedMember,
  shelveTheirDocument,
  TEAM_ME,
  TEAM_ORG,
  type TeamBed,
  THEIR_OWNER,
  theirTask,
  theirTaskId,
} from "@repo/core/test-utils/team-testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const PLAN = "# Ship the sync\n\nThe server keeps every member's documents.\n";

const ARCHIVED = "2026-11-04T09:00:00.000Z";

const PLAN_COPY = `/fake/shared-documents/${TEAM_ORG}/${theirTaskId(1)}/repo/plan.md`;

describe("MemberDocumentPathQuery", () => {
  let directory: string;
  let bed: TeamBed;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "verdikt-member-document-path-"));
    bed = await bootTeam({ directory });
    holdBackgroundCopies(bed.module);
    await connectTeam(bed);
    const document = await shelveTheirDocument(bed, { index: 1, text: PLAN });
    await pullTheirs(bed, { tasks: [theirTask(1)], documents: [document] });
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await bed.module.close();
    await rm(directory, { recursive: true, force: true });
  });

  function pathOf(path = "plan.md") {
    return bed.queries.execute(
      new MemberDocumentPathQuery({ taskId: theirTaskId(1), path }),
    );
  }

  it("gives the path of a document already copied, without asking the server", async () => {
    await bed.queries.execute(
      new ReadMemberDocumentQuery({ taskId: theirTaskId(1), path: "plan.md" }),
    );
    const reads = vi.spyOn(bed.server, "readDocument");

    await expect(pathOf()).resolves.toEqual({ path: PLAN_COPY });
    expect(reads).not.toHaveBeenCalled();
  });

  it("copies a document that has no copy yet, then gives its path", async () => {
    const reads = vi.spyOn(bed.server, "readDocument");

    await expect(pathOf()).resolves.toEqual({ path: PLAN_COPY });
    expect(reads).toHaveBeenCalledTimes(1);
  });

  it("gives no path for a document of an archived task", async () => {
    await pullTheirs(bed, {
      tasks: [theirTask(1, { archivedAt: ARCHIVED, updatedAt: ARCHIVED })],
    });

    await expect(pathOf()).resolves.toEqual({ path: null });
  });

  it("gives no path while the server cannot be reached and the document has no copy", async () => {
    await bed.script(
      [
        ...scriptedMember(TEAM_ME, "Alex"),
        ...scriptedMember(THEIR_OWNER, "Grace"),
      ],
      "unreachable",
    );

    await expect(pathOf()).resolves.toEqual({ path: null });
  });

  it("gives no path for a path the task does not hold", async () => {
    await expect(pathOf("design.md")).resolves.toEqual({ path: null });
  });
});
