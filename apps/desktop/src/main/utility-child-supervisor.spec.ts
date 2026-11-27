import type { Logger } from "@repo/logging/logger";
import { describe, expect, it, vi } from "vitest";

import { stopInTurn } from "./utility-child-supervisor.js";

vi.mock("electron", () => ({ utilityProcess: { fork: vi.fn() } }));

describe("stopInTurn", () => {
  it("stops every child in turn, even after one fails to stop", async () => {
    const stopped: string[] = [];
    const error = vi.fn();
    const logger = { error } as unknown as Logger;

    await stopInTurn(
      [
        {
          name: "host",
          stop: () => {
            stopped.push("host");
            return Promise.reject(new Error("stuck"));
          },
        },
        {
          name: "pty process",
          stop: () => {
            stopped.push("pty process");
            return Promise.resolve();
          },
        },
      ],
      logger,
    );

    expect(stopped).toEqual(["host", "pty process"]);
    expect(error).toHaveBeenCalledExactlyOnceWith("host shutdown failed", {
      err: new Error("stuck"),
    });
  });
});
