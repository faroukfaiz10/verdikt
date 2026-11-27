import { spawnSync } from "node:child_process";

import { RipgrepClient } from "@repo/core/modules/worktree/adapters/worktree-files/ripgrep.client";
import { describe, expect, it } from "vitest";

describe("RipgrepClient", () => {
  it("finds a ripgrep binary that runs", async () => {
    const path = await new RipgrepClient().path();

    const ran = spawnSync(path, ["--version"], { encoding: "utf8" });

    expect(ran.status).toBe(0);
    expect(ran.stdout).toMatch(/^ripgrep \d+\.\d+\.\d+/u);
  });

  it("points a binary inside the app archive to its unpacked copy", () => {
    const client = new RipgrepClient();

    expect(
      client.outsideAsar(
        "/Applications/Verdikt.app/Contents/Resources/app.asar/dist/host/node_modules/@vscode/ripgrep-darwin-arm64/bin/rg",
      ),
    ).toBe(
      "/Applications/Verdikt.app/Contents/Resources/app.asar.unpacked/dist/host/node_modules/@vscode/ripgrep-darwin-arm64/bin/rg",
    );
    expect(client.outsideAsar("/work/node_modules/app.asar.d/rg")).toBe(
      "/work/node_modules/app.asar.d/rg",
    );
  });
});
