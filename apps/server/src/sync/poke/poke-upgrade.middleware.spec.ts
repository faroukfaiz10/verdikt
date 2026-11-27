import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

import { LoggingService } from "@repo/core/modules/logging/logging.service";
import { FakeLoggerAdapter } from "@repo/core/test-utils/fake-adapters";
import express from "express";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { PokeUpgradeMiddleware } from "~/sync/poke/poke-upgrade.middleware";

const POKE_ROUTE = "/api/v1/sync/poke/v1";

const NO_UPGRADE_WARNING =
  "a poke request reached the server without its WebSocket upgrade: a proxy in front of the server may not pass WebSocket upgrades";

describe("PokeUpgradeMiddleware", () => {
  let logger: FakeLoggerAdapter;
  let server: Server;
  let origin: string;

  beforeEach(async () => {
    logger = new FakeLoggerAdapter();
    const middleware = new PokeUpgradeMiddleware(new LoggingService(logger));
    const app = express();
    app.use(middleware.use.bind(middleware));
    app.use((_request, response) => {
      response.status(204).end();
    });
    server = createServer(app);
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    const { port } = server.address() as AddressInfo;
    origin = `http://127.0.0.1:${String(port)}`;
  });

  afterEach(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });

  it("answers 426 to a poke request that lost its upgrade, and warns about the proxy", async () => {
    const response = await fetch(`${origin}${POKE_ROUTE}?attempt=1`);

    expect(response.status).toBe(426);
    expect(response.headers.get("upgrade")).toBe("websocket");
    expect(logger.messages("warn")).toEqual([NO_UPGRADE_WARNING]);
  });

  it("lets every other request through", async () => {
    const response = await fetch(`${origin}/api/v1/sync/pull`);

    expect(response.status).toBe(204);
    expect(logger.messages("warn")).toEqual([]);
  });
});
