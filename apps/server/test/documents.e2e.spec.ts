import { randomUUIDv7 } from "node:crypto";

import type { NestExpressApplication } from "@nestjs/platform-express";
import { startPostgres } from "@repo/core/test-utils/postgres.container";
import { SERVER_API_PREFIX } from "@repo/server-contract/index";
import type { StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { AccountsFixtures, type Joined, join } from "./accounts-fixtures";
import {
  type ServerClient,
  serverClient,
  useServerEnvironment,
} from "./server-under-test";
import {
  contentHashOf,
  documentSave,
  numbered,
  taskSave,
  type UnnumberedMutation,
} from "./sync-fixtures";

async function startServer(): Promise<{
  app: NestExpressApplication;
  baseUrl: string;
}> {
  vi.resetModules();
  const { createApp } = await import("~/app.factory");
  const { StartupService } = await import("~/startup/startup.service");
  const app = await createApp();
  await app.listen(0, "127.0.0.1");
  await app.get(StartupService).run();
  return { app, baseUrl: await app.getUrl() };
}

const PLAN = "# The plan\n\nShip the login fix, then the docs. Ça marche.\n";

function fileOf(content: string | Uint8Array): File {
  return new File([content], "document", {
    type: "application/octet-stream",
  });
}

async function pushAll(
  client: ServerClient,
  mutations: UnnumberedMutation[],
): Promise<(string | null)[]> {
  const pushed = await client.sync.push({
    clientId: randomUUIDv7(),
    mutations: numbered(mutations),
  });
  return pushed.results.map((result) => result.code);
}

describe("a document's content, sent by hash and read back by its row", () => {
  let container: StartedPostgreSqlContainer;
  let app: NestExpressApplication;
  let baseUrl: string;
  let owner: ServerClient;
  let ownerToken: string;
  let alex: Joined;

  beforeAll(async () => {
    container = await startPostgres();
    useServerEnvironment(container.getConnectionUri());
    ({ app, baseUrl } = await startServer());
    const fixtures = new AccountsFixtures(container.getConnectionUri());
    ({ sessionToken: ownerToken } = await fixtures.signUpOwner(
      serverClient(baseUrl),
    ));
    owner = serverClient(baseUrl, ownerToken);
    alex = await join({ baseUrl, owner, email: "alex.martin@example.com" });
  });

  afterAll(async () => {
    await app?.close();
    await container?.stop();
  });

  it("gives back the same bytes, as plain text the browser never sniffs", async () => {
    const taskId = randomUUIDv7();
    const documentId = randomUUIDv7();
    await expect(
      owner.documents.upload({
        query: { hash: contentHashOf(PLAN) },
        body: fileOf(PLAN),
      }),
    ).resolves.toEqual({ stored: true });
    await expect(
      pushAll(owner, [
        taskSave(taskId),
        documentSave({ id: documentId, taskId, content: PLAN }),
      ]),
    ).resolves.toEqual([null, null]);

    const response = await fetch(
      `${baseUrl}${SERVER_API_PREFIX}/documents/content?id=${documentId}`,
      { headers: { authorization: `Bearer ${ownerToken}` } },
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "text/plain;charset=utf-8",
    );
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-verdikt-document-type")).toBe("markdown");
    expect(await response.text()).toBe(PLAN);

    const read = await alex.client.documents.read({ id: documentId });
    expect(read.headers["x-verdikt-document-type"]).toBe("markdown");
    expect(await read.body.text()).toBe(PLAN);
  });

  it("lists and reads only the live documents a member may see", async () => {
    const taskId = randomUUIDv7();
    const [shared, mine, gone] = [
      randomUUIDv7(),
      randomUUIDv7(),
      randomUUIDv7(),
    ];
    await owner.documents.upload({
      query: { hash: contentHashOf(PLAN) },
      body: fileOf(PLAN),
    });
    await pushAll(owner, [
      taskSave(taskId),
      documentSave({ id: shared, taskId, content: PLAN }),
      documentSave(
        { id: mine, taskId, content: PLAN },
        { path: ".verdikt/tasks/fix-login/notes.md", visibility: "private" },
      ),
      documentSave(
        { id: gone, taskId, content: PLAN },
        {
          path: ".verdikt/tasks/fix-login/old.md",
          deletedAt: "2026-11-02T10:00:00.000Z",
        },
      ),
    ]);

    const idsOf = async (client: ServerClient): Promise<string[]> =>
      (await client.documents.list({ taskId })).documents.map(({ id }) => id);

    await expect(idsOf(owner)).resolves.toEqual([mine, shared]);
    await expect(idsOf(alex.client)).resolves.toEqual([shared]);
    await expect(
      alex.client.documents.read({ id: mine }),
    ).rejects.toMatchObject({ code: "DOCUMENTS.NOT_FOUND", status: 404 });
    await expect(owner.documents.read({ id: gone })).rejects.toMatchObject({
      code: "DOCUMENTS.NOT_FOUND",
      status: 404,
    });
  });

  it("answers the same when the content is already there", async () => {
    const upload = {
      query: { hash: contentHashOf(PLAN) },
      body: fileOf(PLAN),
    };
    await owner.documents.upload(upload);

    await expect(owner.documents.upload(upload)).resolves.toEqual({
      stored: true,
    });
  });

  it("refuses content that does not have the hash it is sent under", async () => {
    await expect(
      owner.documents.upload({
        query: { hash: contentHashOf("another text") },
        body: fileOf(PLAN),
      }),
    ).rejects.toMatchObject({ code: "DOCUMENTS.HASH_MISMATCH", status: 400 });
  });

  it.each([
    ["is not UTF-8", Uint8Array.from([0x23, 0x20, 0xff, 0xfe])],
    ["holds a NUL", Uint8Array.from([0x23, 0x00, 0x41])],
  ])("refuses content that %s", async (_why, bytes) => {
    await expect(
      owner.documents.upload({
        query: { hash: contentHashOf(bytes) },
        body: fileOf(bytes),
      }),
    ).rejects.toMatchObject({ code: "DOCUMENTS.NOT_TEXT", status: 400 });
  });

  it("refuses an upload from someone signed out", async () => {
    await expect(
      serverClient(baseUrl).documents.upload({
        query: { hash: contentHashOf(PLAN) },
        body: fileOf(PLAN),
      }),
    ).rejects.toMatchObject({ code: "AUTH.UNAUTHORIZED", status: 401 });
  });
});
