import { FilePlusCorner, X } from "lucide-react";

import { TabLink } from "~/components/app-shell/tab-link";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import { FileKindIcon } from "~/components/ui/document-thumbnail";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip";
import { fileName, iconKindOf } from "~/features/reader/lib/file-path";

type OfferCardProps = {
  path: string;
  age: string;
  onAdd: () => void;
  onDismiss: () => void;
  onOpened: () => void;
  onWarm: () => void;
};

export function OfferCard({
  path,
  age,
  onAdd,
  onDismiss,
  onOpened,
  onWarm,
}: OfferCardProps) {
  const folder = path.slice(0, Math.max(0, path.lastIndexOf("/")));
  return (
    <Card edge="dashed" size="snippet" role="listitem" aria-label={path}>
      <div className="flex items-center gap-1 pr-1">
        <Button
          asChild
          variant="file-row"
          size="file-row"
          className="min-w-0 flex-1"
        >
          <TabLink
            path={path}
            title={`Open ${path}`}
            onPointerEnter={onWarm}
            onFocus={onWarm}
            onClick={onOpened}
          >
            <FileKindIcon
              kind={iconKindOf(path)}
              tone="muted"
              className="size-4 shrink-0"
            />
            <span className="flex min-w-0 flex-1 items-baseline gap-2">
              <span className="shrink-0">{fileName(path)}</span>
              {folder !== "" && (
                <span className="min-w-0 truncate text-detail-muted">
                  {folder}
                </span>
              )}
            </span>
            <span className="shrink-0 text-detail-muted tabular-nums">
              {age}
            </span>
          </TabLink>
        </Button>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost-muted"
              size="icon-xs"
              aria-label="Dismiss"
              onClick={onDismiss}
            >
              <X aria-hidden="true" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Dismiss</TooltipContent>
        </Tooltip>
      </div>
      <div className="flex items-center gap-2 py-1.5 pr-1.5 pl-2">
        <span className="min-w-0 flex-1 truncate text-detail-muted">
          Not an artifact yet
        </span>
        <Button variant="outline" size="xs" onClick={onAdd}>
          <FilePlusCorner aria-hidden="true" />
          Add to artifacts
        </Button>
      </div>
    </Card>
  );
}
