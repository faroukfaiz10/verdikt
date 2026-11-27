import { constants } from "node:fs";
import { type FileHandle, open } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

import { shownPath } from "@repo/core/libs/paths/shown-path";
import {
  SCRIPT_MAX_BYTES,
  type ScriptDiskPort,
  type ScriptFile,
  type ScriptFileInput,
} from "@repo/core/modules/script/adapters/script-disk/script-disk.port";

const READ_TIMEOUT_MS = 5000;
const ABSENT_CODES = new Set(["ENOENT", "ENOTDIR"]);
const LINK_CODES = new Set(["ELOOP", "EMLINK"]);

function codeOf(error: unknown): unknown {
  return error instanceof Error ? Reflect.get(error, "code") : null;
}

export class NodeScriptDiskAdapter implements ScriptDiskPort {
  public async read({ worktree, path }: ScriptFileInput): Promise<ScriptFile> {
    let handle: FileHandle;
    try {
      handle = await open(
        join(worktree, path),
        constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
      );
    } catch (error) {
      const code = codeOf(error);
      if (typeof code === "string" && ABSENT_CODES.has(code)) {
        return { kind: "absent" };
      }
      return {
        kind: "unreadable",
        reason:
          typeof code === "string" && LINK_CODES.has(code)
            ? "not-a-file"
            : "unreadable",
      };
    }
    try {
      return await this.readOpen(handle);
    } catch {
      return { kind: "unreadable", reason: "unreadable" };
    } finally {
      await handle.close();
    }
  }

  public shown(path: string): string {
    return shownPath({ path, home: homedir() });
  }

  private async readOpen(handle: FileHandle): Promise<ScriptFile> {
    const info = await handle.stat();
    if (!info.isFile()) {
      return { kind: "unreadable", reason: "not-a-file" };
    }
    if (info.size > SCRIPT_MAX_BYTES) {
      return { kind: "unreadable", reason: "too-big" };
    }
    const bytes = await handle.readFile({
      signal: AbortSignal.timeout(READ_TIMEOUT_MS),
    });
    if (bytes.length > SCRIPT_MAX_BYTES) {
      return { kind: "unreadable", reason: "too-big" };
    }
    try {
      return {
        kind: "found",
        content: new TextDecoder("utf-8", {
          fatal: true,
          ignoreBOM: true,
        }).decode(bytes),
      };
    } catch {
      return { kind: "unreadable", reason: "not-utf8" };
    }
  }
}
