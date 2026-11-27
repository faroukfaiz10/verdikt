import { X } from "lucide-react";

import { Button } from "~/components/ui/button";
import {
  type LineRange,
  lineRangeLabel,
} from "~/features/reader/lib/line-range";

type LinesChipProps = { lines: LineRange; onClear: () => void };

export function LinesChip({ lines, onClear }: LinesChipProps) {
  return (
    <span className="inline-flex h-6 shrink-0 items-center gap-0.5 rounded-md bg-brand/10 pl-1.5 text-detail font-medium text-brand tabular-nums">
      {lineRangeLabel(lines)}
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label="Clear the highlighted lines"
        onClick={onClear}
      >
        <X aria-hidden="true" />
      </Button>
    </span>
  );
}
