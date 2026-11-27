import { SafeHtml } from "~/features/reader/components/markdown/safe-html";
import type { Block } from "~/features/reader/lib/markdown/block";
import type { ResolvedPaths } from "~/features/reader/lib/reader-document";

type TableBlockProps = {
  block: Extract<Block, { kind: "table" }>;
  targets: ResolvedPaths;
};

export function TableBlock({ block, targets }: TableBlockProps) {
  return (
    <div
      data-table=""
      data-wide={block.wide ? "" : undefined}
      data-before-after={block.beforeAfter ? "" : undefined}
      className="overflow-x-auto"
    >
      <SafeHtml owner={block} part="html" html={block.html} targets={targets} />
    </div>
  );
}
