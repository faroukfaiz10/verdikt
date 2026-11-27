import { PinoLoggerAdapter } from "@repo/core/modules/logging/adapters/logger/pino-logger.adapter";
import { createPinoLogger } from "@repo/logging/logger";
import { describe, expect, it } from "vitest";

describe("PinoLoggerAdapter", () => {
  it("writes through the pino logger of @repo/logging, its children included", () => {
    const records: unknown[] = [];
    const logger = new PinoLoggerAdapter(
      createPinoLogger({
        level: "info",
        bindings: { service: "server" },
        destination: { write: (line) => records.push(JSON.parse(line)) },
      }),
    );

    logger.child({ context: "Database" }).warn("slow query", { ms: 42 });

    expect(records).toEqual([
      expect.objectContaining({
        level: "warn",
        service: "server",
        context: "Database",
        ms: 42,
        msg: "slow query",
      }),
    ]);
  });
});
