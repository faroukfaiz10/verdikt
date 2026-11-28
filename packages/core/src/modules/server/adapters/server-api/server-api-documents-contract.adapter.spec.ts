import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { FakeServerScriptInput } from "@repo/core/modules/server/adapters/server-api/fake-server-api.schema";
import type {
  ServerApiPort,
  SessionKey,
  SyncMutation,
} from "@repo/core/modules/server/adapters/server-api/server-api.port";
import {
  closeReachedServers,
  SERVER_API_IMPLEMENTATIONS,
} from "@repo/core/test-utils/server-api-implementations";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const SCRIPT: FakeServerScriptInput = {
  answers: "ok",
  organisation: "Northwind",
  release: "0.1.0",
  protocol: 1,
  appFloor: { protocol: 1, release: "0.1.0" },
  accounts: [
    { email: "alex@northwind.dev", password: "correct-horse", role: "member" },
  ],
};

const SIGN_IN = {
  email: "alex@northwind.dev",
  password: "correct-horse",
  deviceName: "MacBook Pro",
  appVersion: "0.1.0",
};

const CLIENT_ID = "0190a3c2-7b1e-7c00-8000-0000000000c1";

const TASK_ID = "0190a3c2-7b1e-7c00-8000-0000000000d1";

const DOCUMENT_ID = "0190a3c2-7b1e-7c00-8000-0000000000e1";

const SAVED_AT = "2026-11-20T09:00:00.000Z";

const PLAN = new TextEncoder().encode("# Plan\n\nShip the sync.\n");

function hashOf(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

const ROW = {
  visibility: "organization",
  createdAt: SAVED_AT,
  updatedAt: SAVED_AT,
  deletedAt: null,
};

function taskSave(id: number): SyncMutation {
  return {
    id,
    name: "task.save",
    args: { ...ROW, id: TASK_ID, title: "Fix the login" },
  };
}

function documentSave(id: number, bytes: Uint8Array): SyncMutation {
  return {
    id,
    name: "document.save",
    args: {
      ...ROW,
      id: DOCUMENT_ID,
      taskId: TASK_ID,
      path: ".verdikt/tasks/fix-login/plan.md",
      contentHash: hashOf(bytes),
      size: bytes.length,
    },
  };
}

describe.each(SERVER_API_IMPLEMENTATIONS)(
  "$name keeps the documents half of the server API port's contract",
  ({ reach }) => {
    let directory: string;
    let api: ServerApiPort;
    let session: SessionKey;

    beforeEach(async () => {
      directory = await mkdtemp(join(tmpdir(), "verdikt-fake-server-"));
      const file = join(directory, "test-server.json");
      await writeFile(file, JSON.stringify(SCRIPT));
      const reached = await reach(file);
      api = reached.api();
      const signedIn = await api.signIn(reached.origin, SIGN_IN);
      if (!signedIn.ok) throw new Error("the sign-in was refused");
      session = { origin: reached.origin, token: signedIn.value.token };
    });

    afterEach(async () => {
      await closeReachedServers();
      await rm(directory, { recursive: true, force: true });
    });

    it("gives back the bytes of a document once its row is saved", async () => {
      const put = await api.putDocument(session, {
        hash: hashOf(PLAN),
        bytes: PLAN,
      });
      const pushed = await api.pushMutations(session, {
        clientId: CLIENT_ID,
        mutations: [taskSave(1), documentSave(2, PLAN)],
      });

      expect(put).toEqual({ ok: true, value: null });
      expect(pushed).toMatchObject({
        ok: true,
        value: { kind: "pushed", lastMutationId: 2 },
      });
      expect(await api.listDocuments(session, TASK_ID)).toEqual({
        ok: true,
        value: [
          {
            id: DOCUMENT_ID,
            path: ".verdikt/tasks/fix-login/plan.md",
            contentHash: hashOf(PLAN),
            size: PLAN.length,
            updatedAt: SAVED_AT,
          },
        ],
      });
      expect(await api.readDocument(session, DOCUMENT_ID)).toEqual({
        ok: true,
        value: { kind: "markdown", bytes: PLAN },
      });
    });

    it("answers the same when the content is already there", async () => {
      const upload = { hash: hashOf(PLAN), bytes: PLAN };

      await api.putDocument(session, upload);

      expect(await api.putDocument(session, upload)).toEqual({
        ok: true,
        value: null,
      });
    });

    it("refuses content that does not match its hash", async () => {
      expect(
        await api.putDocument(session, { hash: "a".repeat(64), bytes: PLAN }),
      ).toEqual({ ok: false, failure: "refused", reason: "hash-mismatch" });
    });

    it("refuses content that is not text", async () => {
      const bytes = Uint8Array.from([0x23, 0x00, 0xff]);

      expect(
        await api.putDocument(session, { hash: hashOf(bytes), bytes }),
      ).toEqual({ ok: false, failure: "refused", reason: "not-text" });
    });

    it("refuses a saved row whose content never came", async () => {
      const pushed = await api.pushMutations(session, {
        clientId: CLIENT_ID,
        mutations: [taskSave(1), documentSave(2, PLAN)],
      });

      expect(pushed).toEqual({
        ok: true,
        value: {
          kind: "pushed",
          lastMutationId: 2,
          reached: expect.any(Number),
          results: [
            { id: 1, outcome: "applied", code: null },
            { id: 2, outcome: "refused", code: "SYNC.BLOB_NOT_FOUND" },
          ],
        },
      });
    });

    it("says a document it does not know is gone", async () => {
      expect(await api.readDocument(session, DOCUMENT_ID)).toEqual({
        ok: false,
        failure: "refused",
        reason: "document-gone",
      });
      expect(await api.listDocuments(session, TASK_ID)).toEqual({
        ok: true,
        value: [],
      });
    });

    it("refuses a session it does not know", async () => {
      const stranger = { origin: session.origin, token: "unknown" };

      expect(
        await api.putDocument(stranger, { hash: hashOf(PLAN), bytes: PLAN }),
      ).toEqual({ ok: false, failure: "unauthorized" });
      expect(await api.listDocuments(stranger, TASK_ID)).toEqual({
        ok: false,
        failure: "unauthorized",
      });
    });
  },
);
