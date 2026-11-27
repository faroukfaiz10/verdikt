import { SourceMap, type SourceMapPayload } from "node:module";
import { posix } from "node:path";

import {
  fieldOf,
  numberField,
  stringField,
  stringsField,
} from "./json-fields.js";

export type BundleEntry = {
  code: string;
  map: SourceMapPayload | null;
};

export type MapsBundle = {
  commit: string;
  dirty: boolean;
  version: string;
  buildId: string;
  entries: ReadonlyMap<string, BundleEntry>;
};

export type DecodeResult = {
  text: string;
  mismatches: string[];
  notes: string[];
};

type Position = { line: number; column: number };

export function sourceMapOf(value: unknown): SourceMapPayload {
  const optionalString = (key: string): string =>
    fieldOf(value, key) === undefined ? "" : stringField(value, key);
  const optionalStrings = (key: string): string[] =>
    fieldOf(value, key) === undefined ? [] : stringsField(value, key);
  return {
    file: optionalString("file"),
    version: numberField(value, "version"),
    sources: stringsField(value, "sources"),
    sourcesContent: optionalStrings("sourcesContent"),
    names: optionalStrings("names"),
    mappings: stringField(value, "mappings"),
    sourceRoot: optionalString("sourceRoot"),
  };
}

type Reading =
  | { kind: "decoded"; entry: string; location: string }
  | { kind: "unmapped"; entry: string; hasMap: boolean }
  | { kind: "misfit"; entry: string; reason: string };

const FRAME =
  /(?<path>[^\s()"'\\,]+\.(?:mjs|cjs|js)):(?<line>\d+):(?<column>\d+)/g;
const BUILD_IN_LOG = /\\?"buildId\\?":\s*\\?"(?<buildId>[0-9a-f]+)\\?"/g;
const APP_ORIGIN = /^verdikt-app:\/\/[^/]+\//;
const FILE_ORIGIN = /^file:\/\//;
const DIST_FOLDER = /(?:^|\/)dist\//g;

function candidatesFor(
  path: string,
  entries: ReadonlyMap<string, BundleEntry>,
): { names: string[]; outside: boolean } {
  if (APP_ORIGIN.test(path)) {
    const name = `web/${path.replace(APP_ORIGIN, "")}`;
    return { names: entries.has(name) ? [name] : [], outside: false };
  }
  const clean = path.replace(FILE_ORIGIN, "");
  const inDist = [...clean.matchAll(DIST_FOLDER)].at(-1);
  if (inDist !== undefined) {
    const name = clean.slice(inDist.index + inDist[0].length);
    if (name.includes("node_modules/")) {
      return { names: [], outside: true };
    }
    return { names: entries.has(name) ? [name] : [], outside: false };
  }
  if (clean.startsWith("/") || clean.includes("node_modules/")) {
    return { names: [], outside: true };
  }
  const relative = posix.normalize(clean);
  const names = [...entries.keys()].filter(
    (name) => name === relative || name.endsWith(`/${relative}`),
  );
  return { names, outside: false };
}

function misfit(code: string, { line, column }: Position): string | null {
  const text = code.split("\n")[line - 1];
  if (text === undefined) {
    return `line ${line} does not exist`;
  }
  if (column > text.length + 1) {
    return `line ${line} has ${text.length} columns, not ${column}`;
  }
  return null;
}

function read(name: string, entry: BundleEntry, position: Position): Reading {
  const reason = misfit(entry.code, position);
  if (reason !== null) {
    return { kind: "misfit", entry: name, reason };
  }
  if (entry.map === null) {
    return { kind: "unmapped", entry: name, hasMap: false };
  }
  const found = new SourceMap(entry.map).findEntry(
    position.line - 1,
    position.column - 1,
  );
  if (
    !("originalSource" in found) ||
    found.generatedLine !== position.line - 1 ||
    found.generatedColumn !== position.column - 1
  ) {
    return { kind: "unmapped", entry: name, hasMap: true };
  }
  const source = found.originalSource.replace(/^(?:\.\.\/)+/, "");
  return {
    kind: "decoded",
    entry: name,
    location: `${source}:${found.originalLine + 1}:${found.originalColumn + 1}`,
  };
}

function describe(reading: Reading): string {
  return reading.kind === "decoded"
    ? `${reading.location} [${reading.entry}]`
    : `no source for this position [${reading.entry}]`;
}

function addOnce(list: string[], message: string): void {
  if (!list.includes(message)) {
    list.push(message);
  }
}

export function decodeStack(text: string, bundle: MapsBundle): DecodeResult {
  const mismatches: string[] = [];
  const notes: string[] = [];

  const builds = new Set(
    [...text.matchAll(BUILD_IN_LOG)].flatMap(
      (match) => match.groups?.buildId ?? [],
    ),
  );
  if (builds.size === 0) {
    notes.push(
      `UNPROVEN: this text names no build, and a close build decodes wrong without a sign. Add the "Verdikt starting" line of its log, which must say buildId ${bundle.buildId}`,
    );
  } else if (!builds.has(bundle.buildId)) {
    mismatches.push(
      `this text comes from build ${[...builds].join(", ")}, the zip from build ${bundle.buildId}`,
    );
  } else if (builds.size > 1) {
    notes.push(
      `this text names several builds: ${[...builds].join(", ")}. Keep only the run that crashed`,
    );
  }
  if (bundle.dirty) {
    notes.push(
      `the zip was built from a modified repo: ${bundle.commit} does not hold all of its code`,
    );
  }

  let frames = 0;
  let mapped = 0;
  let missed = 0;
  const decoded = text.replaceAll(FRAME, (raw, ...rest: unknown[]) => {
    const groups = rest.at(-1);
    const path = stringField(groups, "path");
    const position = {
      line: Number(stringField(groups, "line")),
      column: Number(stringField(groups, "column")),
    };
    const { names, outside } = candidatesFor(path, bundle.entries);
    if (outside) {
      return raw;
    }
    frames += 1;
    if (names.length === 0) {
      addOnce(mismatches, `the zip has no file ${path}`);
      return raw;
    }
    const readings = names.flatMap((name) => {
      const entry = bundle.entries.get(name);
      return entry === undefined ? [] : [read(name, entry, position)];
    });
    const fitting = readings.filter((reading) => reading.kind !== "misfit");
    if (fitting.length === 0) {
      for (const reading of readings) {
        if (reading.kind === "misfit") {
          addOnce(mismatches, `${reading.entry}: ${reading.reason}`);
        }
      }
      return raw;
    }
    const exact = fitting.filter((reading) => reading.kind === "decoded");
    if (exact.length > 1) {
      addOnce(
        notes,
        `${path} fits ${exact.map((reading) => reading.entry).join(" and ")}: the stack gives no folder, so each reading is shown`,
      );
      return `AMBIGUOUS ${exact.map(describe).join(" | ")}`;
    }
    const [only] = exact;
    if (only !== undefined) {
      mapped += 1;
      return describe(only);
    }
    if (
      fitting.some((reading) => reading.kind === "unmapped" && reading.hasMap)
    ) {
      mapped += 1;
      missed += 1;
    }
    return fitting.map(describe).join(" | ");
  });
  if (frames === 0) {
    mismatches.push("this text holds no frame of a Verdikt bundle");
  }
  if (missed * 2 > mapped) {
    mismatches.push(
      `${missed} of ${mapped} positions fall on no mapping, while a stack of this build lands on one`,
    );
  }
  return { text: decoded, mismatches, notes };
}
