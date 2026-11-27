import { readFileSync } from "node:fs";

export type BuildStamp = {
  commit: string | null;
  dirty: boolean | null;
  buildId: string | null;
};

const UNKNOWN: BuildStamp = { commit: null, dirty: null, buildId: null };

export function parseBuildInfo(text: string): BuildStamp {
  try {
    const value: unknown = JSON.parse(text);
    const commit: unknown = Reflect.get(Object(value), "commit");
    const dirty: unknown = Reflect.get(Object(value), "dirty");
    const buildId: unknown = Reflect.get(Object(value), "buildId");
    return typeof commit === "string" &&
      typeof dirty === "boolean" &&
      typeof buildId === "string"
      ? { commit, dirty, buildId }
      : UNKNOWN;
  } catch {
    return UNKNOWN;
  }
}

export function readBuildInfo(file: string): BuildStamp {
  try {
    return parseBuildInfo(readFileSync(file, "utf8"));
  } catch {
    return UNKNOWN;
  }
}
