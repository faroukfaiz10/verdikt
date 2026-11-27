import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import {
  OutlineList,
  type TableOfContents,
} from "~/features/reader/components/toc/outline-list";

const MARKS = 36;

export function OutlineRail(contents: TableOfContents) {
  return (
    <div className="group/toc relative z-30 w-toc-rail shrink-0">
      <Button
        variant="ghost"
        size="inline"
        aria-label="Table of contents"
        className="absolute top-13.5 left-0"
      >
        <span className="flex w-toc-rail flex-col items-start gap-1.75 py-2 pl-3">
          {contents.entries.slice(0, MARKS).map((entry) => (
            <span
              key={entry.anchor}
              data-level={entry.level}
              data-current={entry.anchor === contents.active ? "" : undefined}
              className="h-[1.5px] w-3.5 rounded-full bg-foreground/20 data-current:bg-foreground data-[level=3]:w-2"
            />
          ))}
        </span>
      </Button>
      <div className="pointer-events-none absolute top-10 left-2 w-toc-popover opacity-0 transition-opacity duration-100 group-focus-within/toc:pointer-events-auto group-focus-within/toc:opacity-100 group-hover/toc:pointer-events-auto group-hover/toc:opacity-100">
        <Card size="sm">
          <div className="max-h-[min(70vh,560px)] overflow-y-auto px-3.5">
            <OutlineList {...contents} />
          </div>
        </Card>
      </div>
    </div>
  );
}
