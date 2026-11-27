import { constants, type EnableCompileCacheResult } from "node:module";

import type { LoggerPort } from "@repo/core/modules/logging/adapters/logger/logger.port";

type CompileCacheLogger = Pick<LoggerPort, "info" | "warn">;

function statusName(status: number): string {
  const found = Object.entries(constants.compileCacheStatus).find(
    ([, value]) => value === status,
  );
  return found?.[0] ?? String(status);
}

export function reportCompileCache(
  logger: CompileCacheLogger,
  { status, message, directory }: EnableCompileCacheResult,
): void {
  const fields = {
    status: statusName(status),
    ...(message === undefined ? {} : { message }),
    ...(directory === undefined ? {} : { directory }),
  };
  if (status === constants.compileCacheStatus.FAILED) {
    logger.warn(
      "compile cache could not be enabled, the host starts slower",
      fields,
    );
    return;
  }
  logger.info("compile cache", fields);
}
