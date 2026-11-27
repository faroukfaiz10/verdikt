import { CodeXml } from "lucide-react";

import { Button } from "~/components/ui/button";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "~/components/ui/segmented-control";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip";
import type { ReaderView } from "~/features/reader/lib/reader-document";

type ViewSwitchProps = {
  view: ReaderView;
  onViewChange: (view: ReaderView) => void;
  compact: boolean;
};

const VIEWS = [
  { view: "rendered", label: "Rendered" },
  { view: "source", label: "Source" },
] as const;

function CompactSwitch({
  view,
  onViewChange,
}: Omit<ViewSwitchProps, "compact">) {
  const source = view === "source";
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="toggle-muted"
          size="icon-sm"
          aria-label="Source"
          aria-pressed={source}
          onClick={() => {
            onViewChange(source ? "rendered" : "source");
          }}
        >
          <CodeXml aria-hidden="true" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        {source ? "Show it rendered" : "Show its source"}
      </TooltipContent>
    </Tooltip>
  );
}

export function ViewSwitch({ view, onViewChange, compact }: ViewSwitchProps) {
  if (compact) return <CompactSwitch view={view} onViewChange={onViewChange} />;
  return (
    <SegmentedControl size="label" aria-label="View">
      {VIEWS.map((item) => (
        <SegmentedControlItem
          key={item.view}
          size="label"
          aria-current={item.view === view ? "page" : undefined}
          onClick={() => {
            onViewChange(item.view);
          }}
        >
          {item.label}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}
