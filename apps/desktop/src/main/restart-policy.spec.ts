import { describe, expect, it } from "vitest";

import {
  DEFAULT_RESTART_POLICY,
  hostRestartPolicy,
  nextRestartAttempt,
  restartDelay,
  restartsExhausted,
} from "./restart-policy.js";

describe("restart policy", () => {
  it("backs off exponentially up to the cap", () => {
    expect(
      [1, 2, 3, 4, 10].map((attempt) =>
        restartDelay(DEFAULT_RESTART_POLICY, attempt),
      ),
    ).toEqual([250, 500, 1000, 2000, 10_000]);
  });

  it("resets the attempts after a stable run since the host was ready", () => {
    expect(
      nextRestartAttempt(DEFAULT_RESTART_POLICY, {
        attempt: 4,
        readyForMs: 60_000,
      }),
    ).toBe(0);
    expect(
      nextRestartAttempt(DEFAULT_RESTART_POLICY, {
        attempt: 3,
        readyForMs: 1_000,
      }),
    ).toBe(4);
  });

  it("counts a host that never got ready as a failed start", () => {
    expect(
      nextRestartAttempt(DEFAULT_RESTART_POLICY, {
        attempt: 2,
        readyForMs: null,
      }),
    ).toBe(3);
  });

  it("gives up after the maximum of failed starts in a row", () => {
    expect(
      [1, 4, 5, 6].map((attempt) =>
        restartsExhausted(DEFAULT_RESTART_POLICY, attempt),
      ),
    ).toEqual([false, false, true, true]);
  });

  it("keeps the default policy when no variable overrides it", () => {
    expect(hostRestartPolicy({ env: {}, channel: "dev" })).toEqual({
      problem: null,
      policy: DEFAULT_RESTART_POLICY,
    });
  });

  it("takes the boot deadline from the environment in a dev or test build", () => {
    for (const channel of ["dev", "test"] as const) {
      expect(
        hostRestartPolicy({
          env: { VERDIKT_HOST_BOOT_DEADLINE_MS: "8000" },
          channel,
        }),
      ).toEqual({
        problem: null,
        policy: { ...DEFAULT_RESTART_POLICY, bootDeadlineMs: 8000 },
      });
    }
  });

  it("ignores the variable in a build users get", () => {
    for (const channel of ["stable", "beta"] as const) {
      expect(
        hostRestartPolicy({
          env: { VERDIKT_HOST_BOOT_DEADLINE_MS: "soon" },
          channel,
        }),
      ).toEqual({ problem: null, policy: DEFAULT_RESTART_POLICY });
    }
  });

  it("refuses a deadline that is not a positive whole number of milliseconds", () => {
    for (const value of ["soon", "0", "-1", "1.5"]) {
      expect(
        hostRestartPolicy({
          env: { VERDIKT_HOST_BOOT_DEADLINE_MS: value },
          channel: "dev",
        }),
      ).toEqual({
        problem: `VERDIKT_HOST_BOOT_DEADLINE_MS must be a positive whole number of milliseconds, not "${value}"`,
      });
    }
  });
});
