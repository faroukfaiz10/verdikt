import type {
  Colouring,
  ColouringKey,
  TokenTarget,
} from "~/features/reader/lib/engine/engine-protocol";
import { languageNamed } from "~/features/reader/lib/highlight/languages";

function targetName(target: TokenTarget): string {
  switch (target.kind) {
    case "source":
      return "source";
    case "block":
      return `block:${target.index}`;
    case "diff":
      return `diff:${target.index}:${target.side}`;
  }
}

export function colouringOf({
  fingerprint,
  target,
  language,
}: ColouringKey): Colouring | null {
  const engineLanguage = languageNamed(language);
  if (engineLanguage === null) return null;
  return {
    key: `${fingerprint}\n${targetName(target)}\n${engineLanguage}`,
    language: engineLanguage,
  };
}
