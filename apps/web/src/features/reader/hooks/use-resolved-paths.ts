import { useEffect, useEffectEvent, useState } from "react";

import type {
  ReaderLinks,
  ResolvedPaths,
} from "~/features/reader/lib/reader-document";

type Targets = ResolvedPaths;

type Entry = { promise: Promise<Targets>; targets: Targets | null };

export type PathsToResolve = { key: string; paths: readonly string[] };

const REMEMBERED_DOCUMENTS = 32;

const NO_TARGETS: Targets = new Map();

const entries = new Map<string, Entry>();

function remember(key: string, entry: Entry): void {
  entries.delete(key);
  entries.set(key, entry);
  for (const oldest of entries.keys()) {
    if (entries.size <= REMEMBERED_DOCUMENTS) break;
    entries.delete(oldest);
  }
}

function resolved(key: string): Targets | null {
  const entry = entries.get(key);
  const targets = entry?.targets ?? null;
  if (entry === undefined || targets === null) return null;
  remember(key, entry);
  return targets;
}

function resolving(
  { key, paths }: PathsToResolve,
  resolvePaths: ReaderLinks["resolvePaths"],
): Promise<Targets> {
  const known = entries.get(key);
  if (known !== undefined) return known.promise;
  const promise = resolvePaths(paths);
  const entry: Entry = { promise, targets: null };
  remember(key, entry);
  promise.then(
    (targets) => {
      entry.targets = targets;
    },
    () => {
      if (entries.get(key) === entry) entries.delete(key);
    },
  );
  return promise;
}

export function useResolvedPaths(
  document: PathsToResolve | null,
  resolvePaths: ReaderLinks["resolvePaths"],
): Targets {
  const [settled, setSettled] = useState<{
    key: string;
    targets: Targets;
  } | null>(null);
  const resolve = useEffectEvent((toResolve: PathsToResolve) =>
    resolving(toResolve, resolvePaths),
  );
  const key = document?.key ?? null;
  const paths = document?.paths ?? null;
  const known = key === null ? null : resolved(key);

  useEffect(() => {
    if (key === null || paths === null || paths.length === 0) return;
    if (known !== null) return;
    let live = true;
    resolve({ key, paths }).then(
      (targets) => {
        if (live) setSettled({ key, targets });
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [key, paths, known]);

  if (known !== null) return known;
  return settled?.key === key ? settled.targets : NO_TARGETS;
}
