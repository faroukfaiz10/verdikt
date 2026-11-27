import {
  Info,
  Lightbulb,
  MessageSquareWarning,
  OctagonAlert,
  TriangleAlert,
} from "lucide-react";

import { SafeHtml } from "~/features/reader/components/markdown/safe-html";
import type { Block, CalloutTone } from "~/features/reader/lib/markdown/block";
import type { ResolvedPaths } from "~/features/reader/lib/reader-document";

type CalloutBlockProps = {
  block: Extract<Block, { kind: "callout" }>;
  targets: ResolvedPaths;
};

const ICONS: Readonly<Record<CalloutTone, React.ReactNode>> = {
  note: <Info aria-hidden="true" className="size-4 text-info" />,
  tip: <Lightbulb aria-hidden="true" className="size-4 text-success" />,
  important: (
    <MessageSquareWarning
      aria-hidden="true"
      className="size-4 text-callout-important"
    />
  ),
  warning: <TriangleAlert aria-hidden="true" className="size-4 text-warning" />,
  caution: (
    <OctagonAlert aria-hidden="true" className="size-4 text-destructive" />
  ),
};

export function CalloutBlock({ block, targets }: CalloutBlockProps) {
  return (
    <div role="note" className="relative">
      <span className="absolute top-4 left-4">{ICONS[block.tone]}</span>
      <SafeHtml owner={block} part="html" html={block.html} targets={targets} />
    </div>
  );
}
