import { useEffect, useState } from "react";

import type {
  DiagramRequest,
  DiagramResult,
} from "~/features/reader/lib/mermaid/diagram-engine";
import { diagramEngine } from "~/features/reader/lib/mermaid/page-diagram-engine";
import type { ColorScheme } from "~/hooks/use-color-scheme";

type Settled = DiagramRequest & { result: DiagramResult };

const CALM_MS = 120;

function otherScheme(scheme: ColorScheme): ColorScheme {
  return scheme === "dark" ? "light" : "dark";
}

export function useDiagram(
  source: string,
  scheme: ColorScheme,
): DiagramResult | null {
  const [settled, setSettled] = useState<Settled | null>(null);
  const known = diagramEngine().known({ source, scheme });

  useEffect(() => {
    if (known !== null) return;
    const giveUp = new AbortController();
    const calm = window.setTimeout(() => {
      void diagramEngine()
        .draw({ source, scheme }, giveUp.signal)
        .then((result) => {
          if (result !== null && !giveUp.signal.aborted) {
            setSettled({ source, scheme, result });
          }
        });
    }, CALM_MS);
    return () => {
      giveUp.abort();
      window.clearTimeout(calm);
    };
  }, [source, scheme, known]);

  if (known !== null) return known;
  if (settled?.source !== source) {
    return diagramEngine().known({ source, scheme: otherScheme(scheme) });
  }
  return settled.result;
}
