import { CalloutBlock } from "~/features/reader/components/markdown/callout-block";
import { ChangeCard } from "~/features/reader/components/markdown/change-card";
import { CodeBlock } from "~/features/reader/components/markdown/code-block";
import { SafeHtml } from "~/features/reader/components/markdown/safe-html";
import { TableBlock } from "~/features/reader/components/markdown/table-block";
import { DiagramBlock } from "~/features/reader/components/mermaid/diagram-block";
import type { Block } from "~/features/reader/lib/markdown/block";
import type {
  ReaderLinks,
  ResolvedPaths,
} from "~/features/reader/lib/reader-document";

type BlockViewProps = {
  block: Block;
  name: string;
  fingerprint: string;
  index: number;
  targets: ResolvedPaths;
  links: ReaderLinks;
};

export function BlockView({
  block,
  name,
  fingerprint,
  index,
  targets,
  links,
}: BlockViewProps) {
  switch (block.kind) {
    case "code": {
      return (
        <CodeBlock
          block={block}
          part={{ fingerprint, target: { kind: "block", index } }}
        />
      );
    }
    case "diagram": {
      return (
        <DiagramBlock
          block={block}
          part={{ fingerprint, target: { kind: "block", index } }}
          name={name}
        />
      );
    }
    case "table": {
      return <TableBlock block={block} targets={targets} />;
    }
    case "change": {
      return (
        <ChangeCard
          block={block}
          targets={targets}
          links={links}
          fingerprint={fingerprint}
          index={index}
        />
      );
    }
    case "callout": {
      return <CalloutBlock block={block} targets={targets} />;
    }
    case "prose": {
      return (
        <SafeHtml
          owner={block}
          part="html"
          html={block.html}
          targets={targets}
        />
      );
    }
  }
}
