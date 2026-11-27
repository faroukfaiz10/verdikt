import "~/features/reader/components/markdown/anchors.css";
import "~/features/reader/components/source/source-comments.css";
import { Button } from "~/components/ui/button";

type LineLeadProps = {
  line: number;
  count: number;
  open: boolean;
  onToggle: () => void;
};

function labelOf({ line, count }: { line: number; count: number }): string {
  return `${count} ${count === 1 ? "comment" : "comments"} on line ${line}`;
}

export function LineLead({ line, count, open, onToggle }: LineLeadProps) {
  return (
    <>
      <span
        data-line-lead=""
        aria-hidden="true"
        className="w-[22px] shrink-0"
      />
      {count > 0 ? (
        <span
          data-line-count=""
          data-find-skip=""
          className="absolute top-px left-2 select-none"
        >
          <Button
            variant="ghost-muted"
            size="xs"
            className="h-[18px] min-w-[18px]"
            aria-label={labelOf({ line, count })}
            aria-expanded={open}
            onClick={onToggle}
          >
            {count}
          </Button>
        </span>
      ) : null}
    </>
  );
}
