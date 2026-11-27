import { PanelLeft, PanelRight } from "lucide-react";

import { ShortcutHint } from "~/components/shortcut-hint";
import { Button } from "~/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip";
import {
  PANEL_ACTIONS,
  type PanelAction,
} from "~/features/shell/lib/panel-actions";
import type { PanelSide } from "~/features/shell/lib/panel-layout";

type PanelButtonProps = {
  side: PanelSide;
  action: PanelAction;
  onClick: () => void;
};

export function PanelButton({ side, action, onClick }: PanelButtonProps) {
  const label = PANEL_ACTIONS[side][action];
  const { shortcut } = PANEL_ACTIONS[side];
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost-muted"
          size="icon-sm"
          aria-label={label}
          className="app-no-drag shrink-0"
          onClick={onClick}
        >
          {side === "sidebar" ? (
            <PanelLeft aria-hidden="true" />
          ) : (
            <PanelRight aria-hidden="true" />
          )}
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        <span>{label}</span>
        <ShortcutHint id={shortcut} />
      </TooltipContent>
    </Tooltip>
  );
}
