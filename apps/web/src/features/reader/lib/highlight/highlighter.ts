import type * as Highlights from "@pierre/highlights";

import type { SourceCode } from "~/features/reader/lib/engine/engine-protocol";
import { languageNamed } from "~/features/reader/lib/highlight/languages";
import { encodeTokens } from "~/features/reader/lib/highlight/line-tokens";

const NEUTRAL: Highlights.Theme = {
  name: "none",
  appearance: "light",
  style: {},
};

let engine: Promise<typeof Highlights> | null = null;
let reported = false;

function report(error: unknown): void {
  if (reported) return;
  reported = true;
  console.error("The reader could not colour code", error);
}

export async function tokenize({
  language,
  code,
}: SourceCode): Promise<Uint32Array | null> {
  const lang = languageNamed(language);
  if (lang === null) return null;
  try {
    engine ??= import("@pierre/highlights");
    const { LiveTokenizer, isSupportedLanguage, tokenNames } = await engine;
    if (!isSupportedLanguage(lang)) return null;
    const tokenizer = new LiveTokenizer({ lang, code, theme: NEUTRAL });
    try {
      return encodeTokens({
        lines: tokenizer,
        names: tokenNames,
        language: lang,
      });
    } finally {
      tokenizer.dispose();
    }
  } catch (error) {
    report(error);
    return null;
  }
}
