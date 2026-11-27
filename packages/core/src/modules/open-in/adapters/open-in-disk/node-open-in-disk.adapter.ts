import { realpath, stat } from "node:fs/promises";
import { homedir } from "node:os";

import { shownPath } from "@repo/core/libs/paths/shown-path";
import type {
  OpenInDiskPort,
  ResolvedPath,
} from "@repo/core/modules/open-in/adapters/open-in-disk/open-in-disk.port";

export class NodeOpenInDiskAdapter implements OpenInDiskPort {
  public async resolve(path: string): Promise<ResolvedPath | null> {
    try {
      const real = await realpath(path);
      const info = await stat(real);
      if (info.isDirectory()) {
        return { real, kind: "directory" };
      }
      return info.isFile() ? { real, kind: "file" } : null;
    } catch {
      return null;
    }
  }

  public shown(path: string): string {
    return shownPath({ path, home: homedir() });
  }
}
