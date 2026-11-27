import { useEffect, useState, useSyncExternalStore } from "react";

import { readerEngine } from "~/features/reader/lib/engine/reader-engine";
import type { ParsedDocument } from "~/features/reader/lib/markdown/block";
import {
  RENDER_LIMIT,
  type ReaderDocument,
} from "~/features/reader/lib/reader-document";

export type ParsedState =
  | { status: "parsing" }
  | { status: "ready"; document: ParsedDocument }
  | { status: "too-large" }
  | { status: "failed" };

type Settled = { key: string; state: ParsedState };

type ParsedSource = Pick<ReaderDocument, "path" | "text" | "fingerprint">;

const PARSING: ParsedState = { status: "parsing" };
const TOO_LARGE: ParsedState = { status: "too-large" };
const FAILED: ParsedState = { status: "failed" };

function folderOf(path: string): string {
  return path.slice(0, path.lastIndexOf("/") + 1);
}

function subscribeToParsed(listener: () => void): () => void {
  return readerEngine().onParsed(listener);
}

export function useParseAhead(documents: readonly ParsedSource[]): void {
  useEffect(() => {
    for (const { path, text, fingerprint } of documents) {
      if (text.length > RENDER_LIMIT) continue;
      readerEngine()
        .parse({ fingerprint, text, folder: folderOf(path) })
        .catch(() => null);
    }
  }, [documents]);
}

export function useParsedDocument(
  document: ReaderDocument | null,
): ParsedState {
  const [settled, setSettled] = useState<Settled | null>(null);
  const fingerprint = document?.fingerprint ?? null;
  const text = document?.text ?? "";
  const folder = folderOf(document?.path ?? "");
  const key = fingerprint === null ? null : `${folder}\n${fingerprint}`;
  const tooLarge = text.length > RENDER_LIMIT;
  const cached = useSyncExternalStore(subscribeToParsed, () =>
    fingerprint === null
      ? null
      : readerEngine().parsed({ fingerprint, folder }),
  );

  useEffect(() => {
    if (fingerprint === null || key === null || tooLarge || cached !== null) {
      return;
    }
    let live = true;
    readerEngine()
      .parse({ fingerprint, text, folder })
      .then(
        (parsed) => {
          if (live) {
            setSettled({ key, state: { status: "ready", document: parsed } });
          }
        },
        () => {
          if (live) setSettled({ key, state: FAILED });
        },
      );
    return () => {
      live = false;
    };
  }, [fingerprint, key, text, folder, tooLarge, cached]);

  if (tooLarge) return TOO_LARGE;
  if (cached !== null) return { status: "ready", document: cached };
  return settled?.key === key ? settled.state : PARSING;
}
