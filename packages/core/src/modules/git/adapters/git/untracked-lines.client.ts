import { constants } from "node:fs";
import { open } from "node:fs/promises";

const MAX_BYTES = 1024 * 1024;
const LINE_BREAK = 10;
const NUL = 0;

export class UntrackedLinesClient {
  public async count(path: string): Promise<number | null> {
    try {
      const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
      try {
        const found = await file.stat();
        if (!found.isFile() || found.size > MAX_BYTES) {
          return null;
        }
        return this.linesOf(await file.readFile());
      } finally {
        await file.close();
      }
    } catch {
      return null;
    }
  }

  private linesOf(bytes: Uint8Array): number | null {
    if (bytes.length > MAX_BYTES || bytes.includes(NUL)) {
      return null;
    }
    const breaks = bytes.filter((byte) => byte === LINE_BREAK).length;
    return bytes.length > 0 && bytes.at(-1) !== LINE_BREAK
      ? breaks + 1
      : breaks;
  }
}
