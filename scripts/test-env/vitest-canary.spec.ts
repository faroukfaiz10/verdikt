import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { homedir, userInfo } from "node:os";
import { join } from "node:path";

import { expect, it } from "vitest";

import { takeViolations } from "./guards.mts";

it("moves the home, removes credentials and fails claude under Vitest", () => {
  expect(homedir()).not.toBe(userInfo().homedir);
  expect(process.env.GIT_CONFIG_NOSYSTEM).toBe("1");
  expect(process.env.GIT_DIR).toBeUndefined();
  expect(process.env.ANTHROPIC_API_KEY).toBeUndefined();
  expect(spawnSync("claude", ["--version"]).status).toBe(1);
});

it("refuses a write to the real home and any request to the network", async () => {
  expect(() =>
    writeFileSync(join(userInfo().homedir, ".verdikt-test-canary"), "x"),
  ).toThrow(/real home/);
  expect(takeViolations()).toHaveLength(1);
  await expect(fetch("https://example.com")).rejects.toThrow(/network/);
});
