import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { InMemoryMemberDocumentCopiesAdapter } from "@repo/core/modules/team/adapters/member-document-copies/in-memory-member-document-copies.adapter";
import type {
  MemberDocumentCopiesPort,
  MemberDocumentCopyPlace,
} from "@repo/core/modules/team/adapters/member-document-copies/member-document-copies.port";
import { NodeMemberDocumentCopiesAdapter } from "@repo/core/modules/team/adapters/member-document-copies/node-member-document-copies.adapter";
import { FakeLoggerAdapter } from "@repo/core/test-utils/fake-adapters";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const ORG = "0193f5a0-7c1e-7a00-8000-000000000001";

const TASK = "0193f5a0-7c1e-7a00-8000-000000000011";

const OTHER_TASK = "0193f5a0-7c1e-7a00-8000-000000000012";

const OTHER_ORG = "0193f5a0-7c1e-7a00-8000-000000000002";

interface Copies {
  root: string;
  port: MemberDocumentCopiesPort;
  close: () => Promise<void>;
}

function bytesOf(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

function placeOf(
  file: string,
  task: { orgId?: string; taskId?: string } = {},
): MemberDocumentCopyPlace {
  return { orgId: task.orgId ?? ORG, taskId: task.taskId ?? TASK, file };
}

async function diskCopies(): Promise<Copies> {
  const data = await mkdtemp(join(tmpdir(), "verdikt-member-copies-"));
  const root = join(data, "shared-documents");
  return {
    root,
    port: new NodeMemberDocumentCopiesAdapter({
      root,
      legacyFolder: join(data, "member-documents"),
      logger: new FakeLoggerAdapter(),
    }),
    close: () => rm(data, { recursive: true, force: true }),
  };
}

function memoryCopies(): Promise<Copies> {
  const root = "/fake/shared-documents";
  return Promise.resolve({
    root,
    port: new InMemoryMemberDocumentCopiesAdapter(root),
    close: () => Promise.resolve(),
  });
}

describe.each([
  { name: "NodeMemberDocumentCopiesAdapter", make: diskCopies },
  { name: "InMemoryMemberDocumentCopiesAdapter", make: memoryCopies },
])("$name keeps the member document copies' contract", ({ make }) => {
  let copies: Copies;

  beforeEach(async () => {
    copies = await make();
  });

  afterEach(async () => {
    await copies.close();
  });

  it("gives back what it wrote, at its task's folder under its copy name", async () => {
    const plan = bytesOf("# Plan\n\nShip the sync.\n");

    await copies.port.write(placeOf("plan.md"), plan);
    await copies.port.write(placeOf("repo/docs/notes.md"), bytesOf("notes"));

    await expect(copies.port.read(placeOf("plan.md"))).resolves.toEqual(plan);
    await expect(copies.port.pathOf(placeOf("plan.md"))).resolves.toBe(
      join(copies.root, ORG, TASK, "plan.md"),
    );
    await expect(
      copies.port.pathOf(placeOf("repo/docs/notes.md")),
    ).resolves.toBe(join(copies.root, ORG, TASK, "repo", "docs", "notes.md"));
  });

  it("writes a new content over the copy it holds", async () => {
    await copies.port.write(placeOf("plan.md"), bytesOf("# Plan v1"));

    await copies.port.write(placeOf("plan.md"), bytesOf("# Plan v2"));

    await expect(copies.port.read(placeOf("plan.md"))).resolves.toEqual(
      bytesOf("# Plan v2"),
    );
  });

  it("gives no content and no path for a copy it never wrote", async () => {
    await expect(copies.port.read(placeOf("plan.md"))).resolves.toBeNull();
    await expect(copies.port.pathOf(placeOf("plan.md"))).resolves.toBeNull();
  });

  it("removes the copies of one task and leaves the others", async () => {
    await copies.port.write(placeOf("plan.md"), bytesOf("mine"));
    await copies.port.write(
      placeOf("plan.md", { taskId: OTHER_TASK }),
      bytesOf("theirs"),
    );

    await copies.port.removeTask({ orgId: ORG, taskId: TASK });

    await expect(copies.port.read(placeOf("plan.md"))).resolves.toBeNull();
    await expect(
      copies.port.read(placeOf("plan.md", { taskId: OTHER_TASK })),
    ).resolves.toEqual(bytesOf("theirs"));
    await expect(copies.port.kept()).resolves.toEqual([
      { orgId: ORG, taskId: OTHER_TASK },
    ]);
  });

  it("removes one copy and leaves the other copies of its task", async () => {
    await copies.port.write(placeOf("repo/docs/notes.md"), bytesOf("notes"));
    await copies.port.write(placeOf("plan.md"), bytesOf("plan"));

    await copies.port.remove(placeOf("repo/docs/notes.md"));

    await expect(
      copies.port.read(placeOf("repo/docs/notes.md")),
    ).resolves.toBeNull();
    await expect(
      copies.port.pathOf(placeOf("repo/docs/notes.md")),
    ).resolves.toBeNull();
    await expect(copies.port.read(placeOf("plan.md"))).resolves.toEqual(
      bytesOf("plan"),
    );
    await expect(copies.port.kept()).resolves.toEqual([
      { orgId: ORG, taskId: TASK },
    ]);
  });

  it("removes a copy it never wrote without failing", async () => {
    await expect(
      copies.port.remove(placeOf("plan.md")),
    ).resolves.toBeUndefined();
  });

  it("removes a task it holds nothing of without failing", async () => {
    await expect(
      copies.port.removeTask({ orgId: ORG, taskId: TASK }),
    ).resolves.toBeUndefined();
  });

  it("lists the tasks it holds copies of, in every organisation", async () => {
    await copies.port.write(placeOf("plan.md"), bytesOf("one"));
    await copies.port.write(
      placeOf("a.md", { taskId: OTHER_TASK }),
      bytesOf("two"),
    );
    await copies.port.write(
      placeOf("b.md", { orgId: OTHER_ORG }),
      bytesOf("three"),
    );

    const kept = await copies.port.kept();

    expect(
      kept.toSorted((one, other) =>
        `${one.orgId}/${one.taskId}`.localeCompare(
          `${other.orgId}/${other.taskId}`,
        ),
      ),
    ).toEqual([
      { orgId: ORG, taskId: TASK },
      { orgId: ORG, taskId: OTHER_TASK },
      { orgId: OTHER_ORG, taskId: TASK },
    ]);
  });

  it.each([
    ["a file that climbs out of its task", placeOf("../other/plan.md")],
    ["an absolute file", placeOf("/etc/passwd")],
    ["an empty file", placeOf("")],
    [
      "a task that climbs out of its organisation",
      placeOf("plan.md", { taskId: ".." }),
    ],
    ["an organisation with a slash", placeOf("plan.md", { orgId: "a/b" })],
  ])("refuses %s", async (_name, place) => {
    await expect(copies.port.write(place, bytesOf("x"))).rejects.toMatchObject({
      code: "GENERIC.ARGUMENT_INVALID",
    });
    await expect(copies.port.read(place)).rejects.toMatchObject({
      code: "GENERIC.ARGUMENT_INVALID",
    });
    await expect(copies.port.pathOf(place)).rejects.toMatchObject({
      code: "GENERIC.ARGUMENT_INVALID",
    });
    await expect(copies.port.remove(place)).rejects.toMatchObject({
      code: "GENERIC.ARGUMENT_INVALID",
    });
  });
});
