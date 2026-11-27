import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { join } from "node:path";

import { superviseChild } from "./supervise.mts";
import { resolveWorktreeSlot, worktreeEnv } from "./worktree.mts";

const OPEN_LINK = /<a class="open" href="([^"]+)"/u;

const WEB_PAGE = /^https?:\/\//u;

export function appLinkInPage(html: string): string | null {
  const href = OPEN_LINK.exec(html)?.[1];
  return href === undefined ? null : href.replaceAll("&amp;", "&");
}

export function devLinkArgs({
  appDir,
  link,
}: {
  appDir: string;
  link: string;
}): string[] {
  return [appDir, link];
}

async function appLinkOf(given: string): Promise<string> {
  if (!WEB_PAGE.test(given)) {
    return given;
  }
  const page = await fetch(given);
  const link = appLinkInPage(await page.text());
  if (link === null) {
    throw new Error(`${given} opens no Verdikt link`);
  }
  return link;
}

if (process.argv[1] === import.meta.filename) {
  const [given] = process.argv.slice(2);
  if (given === undefined) {
    console.error(
      "usage: pnpm dev:link <verdikt-dev://… link, or the server's https link>",
    );
    process.exit(2);
  }
  const slot = await resolveWorktreeSlot();
  const appDir = join(slot.root, "apps", "desktop");
  const electron: unknown = createRequire(join(appDir, "package.json"))(
    "electron",
  );
  if (typeof electron !== "string") {
    throw new TypeError("cannot resolve the Electron binary");
  }
  const child = spawn(
    electron,
    devLinkArgs({ appDir, link: await appLinkOf(given) }),
    {
      cwd: appDir,
      env: { ...process.env, ...worktreeEnv(slot) },
      stdio: "inherit",
    },
  );
  superviseChild(child);
}
