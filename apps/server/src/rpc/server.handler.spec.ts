import { type Server, createServer } from "node:http";
import type { AddressInfo } from "node:net";

import type { CommandBus, QueryBus } from "@nestjs/cqrs";
import { implement } from "@orpc/server";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import { FakeLoggerAdapter } from "@repo/core/test-utils/fake-adapters";
import { accessProcedure, serverProcedure } from "@repo/server-contract/access";
import { commonErrors } from "@repo/server-contract/errors";
import { serverContract } from "@repo/server-contract/index";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

import { AccessPolicy } from "~/access/access.policy";
import { accessMiddleware, signedInMiddleware } from "~/rpc/access.middleware";
import type { ServerContext } from "~/rpc/server.context";
import { ServerRpcHandler } from "~/rpc/server.handler";

const localContract = {
  compatibility: serverContract.compatibility,
  notes: {
    count: accessProcedure
      .meta({ access: "public" })
      .route({ method: "GET", path: "/notes/count" })
      .output(z.object({ notes: z.number() })),
    open: serverProcedure
      .meta({ access: "public" })
      .route({ method: "GET", path: "/notes/open" })
      .output(z.object({ notes: z.number() })),
    mine: serverProcedure
      .meta({ access: "member" })
      .route({ method: "GET", path: "/notes/mine" })
      .output(z.object({ notes: z.number() })),
    all: serverProcedure
      .meta({ access: { permission: "member:list" } })
      .route({ method: "GET", path: "/notes/all" })
      .output(z.object({ notes: z.number() })),
    misdeclared: serverProcedure
      .meta({ access: "public" })
      .route({ method: "GET", path: "/notes/misdeclared" })
      .output(z.object({ notes: z.number() })),
  },
};

const os = implement(localContract)
  .$context<ServerContext>()
  .use(accessMiddleware);

const localRouter = os.router({
  compatibility: {
    get: os.compatibility.get.handler(() => ({
      server: { version: "0.1.0", protocol: 1 },
      app: { minProtocol: 1, minVersion: "0.1.0" },
      features: [],
    })),
  },
  notes: {
    count: os.notes.count.handler(() => ({ notes: 13 })),
    open: os.notes.open.handler(() => ({ notes: 3 })),
    mine: os.notes.mine.handler(() => ({ notes: 1 })),
    all: os.notes.all.handler(() => ({ notes: 9 })),
    misdeclared: os.notes.misdeclared
      .use(signedInMiddleware)
      .handler(() => ({ notes: 0 })),
  },
});

describe("ServerRpcHandler", () => {
  const gate = { migrated: false, isMigrated: () => gate.migrated };
  const seenByViewers: Headers[] = [];
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    const handler = new ServerRpcHandler({
      router: localRouter,
      queryBus: {} as QueryBus,
      commandBus: {} as CommandBus,
      migrations: gate,
      access: new AccessPolicy(),
      viewers: {
        resolveViewer: (headers) => {
          seenByViewers.push(headers);
          return Promise.resolve(null);
        },
      },
      rateLimiter: { take: () => null },
      logger: new LoggingService(new FakeLoggerAdapter()),
    });
    server = createServer((request, response) => {
      void handler.handle(request, response).then((matched) => {
        if (!matched) {
          response.statusCode = 404;
          response.end();
        }
      });
    });
    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", resolve);
    });
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
  });

  afterAll(async () => {
    await new Promise((resolve) => {
      server.close(resolve);
    });
  });

  describe("while the database migrates", () => {
    it("answers a procedure that may return SERVER.MIGRATING with 503 SERVER.MIGRATING and a Retry-After", async () => {
      gate.migrated = false;

      const response = await fetch(`${baseUrl}/notes/open`);

      expect(response.status).toBe(503);
      expect(response.headers.get("retry-after")).toBe("2");
      await expect(response.json()).resolves.toMatchObject({
        defined: true,
        code: "SERVER.MIGRATING",
        status: 503,
        data: { retryAfterSeconds: 2 },
      });
    });

    it.each(["/compatibility", "/notes/count"])(
      "answers %s, whose contract never returns SERVER.MIGRATING",
      async (path) => {
        gate.migrated = false;

        const response = await fetch(`${baseUrl}${path}`);

        expect(response.status).toBe(200);
        expect(response.headers.get("retry-after")).toBeNull();
      },
    );
  });

  describe("once the database is migrated", () => {
    it("serves a public procedure", async () => {
      gate.migrated = true;

      const response = await fetch(`${baseUrl}/notes/open`);

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({ notes: 3 });
    });

    it.each(["mine", "all"])(
      "refuses %s to a caller who is not signed in, with 401 AUTH.UNAUTHORIZED",
      async (name) => {
        gate.migrated = true;

        const response = await fetch(`${baseUrl}/notes/${name}`);

        expect(response.status).toBe(401);
        await expect(response.json()).resolves.toMatchObject({
          defined: true,
          code: "AUTH.UNAUTHORIZED",
          message: commonErrors["AUTH.UNAUTHORIZED"].message,
        });
      },
    );
  });

  it("hands whoever resolves the viewer the bearer token, and never a cookie", async () => {
    gate.migrated = true;
    seenByViewers.length = 0;

    const response = await fetch(`${baseUrl}/notes/mine`, {
      headers: {
        authorization: "Bearer a-session-token",
        cookie: "better-auth.session_token=a-session-token.signature",
      },
    });

    expect(response.status).toBe(401);
    expect(seenByViewers).toHaveLength(1);
    expect(seenByViewers[0]?.get("authorization")).toBe(
      "Bearer a-session-token",
    );
    expect(seenByViewers[0]?.has("cookie")).toBe(false);
  });

  it("fails, never answers 401 itself, when a public procedure asks for a member", async () => {
    gate.migrated = true;

    const response = await fetch(`${baseUrl}/notes/misdeclared`);

    expect(response.status).toBe(500);
  });

  it("leaves a path outside the contract to the next handler", async () => {
    const response = await fetch(`${baseUrl}/nowhere`);

    expect(response.status).toBe(404);
  });
});
