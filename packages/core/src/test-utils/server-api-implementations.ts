import { FakeServerApiAdapter } from "@repo/core/modules/server/adapters/server-api/fake-server-api.adapter";
import { HttpServerApiAdapter } from "@repo/core/modules/server/adapters/server-api/http-server-api.adapter";
import type { ServerApiPort } from "@repo/core/modules/server/adapters/server-api/server-api.port";
import { startContractServer } from "@repo/core/test-utils/contract-server";

const FAKE_ORIGIN = "https://verdikt.northwind.dev";

export interface Reached {
  origin: string;
  api: () => ServerApiPort;
}

export interface ServerApiImplementation {
  name: string;
  reach: (scriptFile: string | null) => Promise<Reached>;
}

const opened: (() => Promise<void>)[] = [];

export const SERVER_API_IMPLEMENTATIONS: ServerApiImplementation[] = [
  {
    name: "FakeServerApiAdapter",
    reach: (scriptFile) =>
      Promise.resolve({
        origin: FAKE_ORIGIN,
        api: () => new FakeServerApiAdapter(scriptFile),
      }),
  },
  {
    name: "HttpServerApiAdapter, before a server typed by the contract",
    reach: async (scriptFile) => {
      const server = await startContractServer(
        new FakeServerApiAdapter(scriptFile),
      );
      opened.push(() => server.close());
      return {
        origin: server.origin,
        api: () =>
          new HttpServerApiAdapter({ logger: { warn: () => undefined } }),
      };
    },
  },
];

export async function closeReachedServers(): Promise<void> {
  await Promise.all(opened.splice(0).map((close) => close()));
}
