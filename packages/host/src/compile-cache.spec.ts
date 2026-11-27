import { constants } from "node:module";

import { reportCompileCache } from "@repo/host/compile-cache";
import { describe, expect, it, vi } from "vitest";

const { compileCacheStatus } = constants;

function logger() {
  return { info: vi.fn(), warn: vi.fn() };
}

describe("reportCompileCache", () => {
  it("warns with Node's message when the cache could not be enabled", () => {
    const log = logger();

    reportCompileCache(log, {
      status: compileCacheStatus.FAILED,
      message: "EACCES: permission denied, mkdir '/cache'",
    });

    expect(log.warn).toHaveBeenCalledExactlyOnceWith(
      "compile cache could not be enabled, the host starts slower",
      {
        status: "FAILED",
        message: "EACCES: permission denied, mkdir '/cache'",
      },
    );
    expect(log.info).not.toHaveBeenCalled();
  });

  it.each([
    ["ENABLED", compileCacheStatus.ENABLED],
    ["ALREADY_ENABLED", compileCacheStatus.ALREADY_ENABLED],
  ])("tells in info where a %s cache lives", (name, status) => {
    const log = logger();

    reportCompileCache(log, { status, directory: "/cache" });

    expect(log.info).toHaveBeenCalledExactlyOnceWith("compile cache", {
      status: name,
      directory: "/cache",
    });
    expect(log.warn).not.toHaveBeenCalled();
  });

  it("never warns about a cache turned off on purpose", () => {
    const log = logger();

    reportCompileCache(log, { status: compileCacheStatus.DISABLED });

    expect(log.info).toHaveBeenCalledExactlyOnceWith("compile cache", {
      status: "DISABLED",
    });
    expect(log.warn).not.toHaveBeenCalled();
  });
});
