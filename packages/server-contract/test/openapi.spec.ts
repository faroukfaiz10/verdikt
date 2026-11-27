import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

import {
  SNAPSHOT_PATH,
  generateServerDocument,
} from "../scripts/openapi-document.js";

describe("the OpenAPI snapshot", () => {
  it("is what the contract generates, so a contract change shows in review", async () => {
    const committed: unknown = JSON.parse(
      await readFile(SNAPSHOT_PATH, "utf8"),
    );
    const generated: unknown = JSON.parse(
      JSON.stringify(await generateServerDocument()),
    );

    expect(
      committed,
      "openapi/server.openapi.json is stale: run `pnpm --filter @repo/server-contract openapi:write` and commit it",
    ).toEqual(generated);
  });
});
