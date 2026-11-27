import { getDesktopBridge } from "@repo/sdk/electron-client";

export type PathOfFile = (file: File) => string | null;

export function pathOfFile(file: File): string | null {
  return getDesktopBridge()?.pathOfFile(file) ?? null;
}
