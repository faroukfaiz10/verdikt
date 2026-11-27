import { fileURLToPath } from "node:url";

import { OpenAPIGenerator } from "@orpc/openapi";
import { ZodToJsonSchemaConverter } from "@orpc/zod/zod4";

import { SERVER_API_PREFIX, serverContract } from "../src/index.js";

export const SNAPSHOT_PATH = fileURLToPath(
  new URL("../openapi/server.openapi.json", import.meta.url),
);

export const BASELINE_PATH = fileURLToPath(
  new URL("../openapi/baseline.openapi.json", import.meta.url),
);

export const REVERSE_LEVELS_PATH = fileURLToPath(
  new URL("../openapi/reverse-levels.txt", import.meta.url),
);

export async function generateServerDocument(): Promise<unknown> {
  const generator = new OpenAPIGenerator({
    schemaConverters: [new ZodToJsonSchemaConverter()],
  });
  return generator.generate(serverContract, {
    info: {
      title: "Verdikt server",
      version: "1",
      description:
        "The contract between the Verdikt app and a self-hosted Verdikt server. It only grows (ADR-0007).",
    },
    servers: [{ url: SERVER_API_PREFIX }],
  });
}
