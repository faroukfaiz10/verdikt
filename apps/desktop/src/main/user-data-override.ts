import { realpathSync } from "node:fs";
import { basename, dirname, join, resolve, sep } from "node:path";

import { shippedProductNames } from "./channel.js";

function isMissing(error: unknown): boolean {
  return error instanceof Error && Reflect.get(error, "code") === "ENOENT";
}

function comparable(path: string): string {
  const absolute = resolve(path);
  try {
    return realpathSync(absolute).normalize("NFC").toLowerCase();
  } catch (error) {
    const parent = dirname(absolute);
    if (!isMissing(error) || parent === absolute) {
      return absolute.normalize("NFC").toLowerCase();
    }
    return join(comparable(parent), basename(absolute).toLowerCase());
  }
}

export function shippedDataProblem(input: {
  userData: string;
  appData: string;
}): string | null {
  const userData = comparable(input.userData);
  for (const productName of shippedProductNames()) {
    const shipped = comparable(join(input.appData, productName));
    if (userData === shipped || userData.startsWith(`${shipped}${sep}`)) {
      return `VERDIKT_USER_DATA_DIR ${input.userData} is the data of ${productName}, a shipped channel. Use a folder of its own.`;
    }
  }
  return null;
}
