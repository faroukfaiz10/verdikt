import { useEffect, useState } from "react";

import { colouringOf } from "~/features/reader/lib/engine/colouring";
import type { ColouringInput } from "~/features/reader/lib/engine/engine-protocol";
import { readerEngine } from "~/features/reader/lib/engine/reader-engine";

type Settled = { key: string; tokens: Uint32Array | null };

export function useTokens(input: ColouringInput | null): Uint32Array | null {
  const [settled, setSettled] = useState<Settled | null>(null);
  const colouring = input === null ? null : colouringOf(input);
  const key = colouring?.key ?? null;
  const language = colouring?.language ?? "";
  const code = input?.code ?? "";
  const known = key === null ? null : readerEngine().knownTokens(key);

  useEffect(() => {
    if (key === null || known !== null) return;
    let live = true;
    void readerEngine()
      .tokens({ key, language, code })
      .then((tokens) => {
        if (live) setSettled({ key, tokens });
      });
    return () => {
      live = false;
    };
  }, [key, language, code, known]);

  if (known !== null) return known;
  return settled?.key === key ? settled.tokens : null;
}
