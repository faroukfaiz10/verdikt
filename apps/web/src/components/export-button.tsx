import { Download } from "lucide-react";

import { Button } from "~/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip";

type ExportButtonProps = {
  placement: "footer" | "notice";
  pending: boolean;
  onExport: () => void;
};

export function ExportButton({
  placement,
  pending,
  onExport,
}: ExportButtonProps) {
  if (placement === "notice") {
    return (
      <Button
        variant="outline"
        size="sm"
        className="shrink-0"
        disabled={pending}
        onClick={onExport}
      >
        Export a copy
      </Button>
    );
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost-muted"
          size="xs"
          className="ml-auto"
          disabled={pending}
          onClick={onExport}
        >
          <Download aria-hidden="true" />
          Export
        </Button>
      </TooltipTrigger>
      <TooltipContent>Export a copy of your tasks and documents</TooltipContent>
    </Tooltip>
  );
}
