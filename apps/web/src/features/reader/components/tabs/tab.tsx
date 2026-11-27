import { TabLink } from "~/components/app-shell/tab-link";
import { ShortcutHint } from "~/components/shortcut-hint";
import { FileKindIcon } from "~/components/ui/document-thumbnail";
import {
  TabStripClose,
  TabStripTab,
  TabStripTrigger,
} from "~/components/ui/tab-strip";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip";
import { TabMenu } from "~/features/reader/components/tabs/tab-menu";
import { fileName, iconKindOf } from "~/features/reader/lib/file-path";

export type TabGestures = {
  onClose: (path: string) => void;
  onOpenFullPage: (path: string) => void;
};

type TabProps = TabGestures & {
  path: string;
  shown: boolean;
  lifted: boolean;
  onPointerDown: (event: React.PointerEvent) => void;
};

export function Tab({
  path,
  shown,
  lifted,
  onPointerDown,
  onClose,
  onOpenFullPage,
}: TabProps) {
  const name = fileName(path);
  return (
    <TabMenu
      onOpenFullPage={() => {
        onOpenFullPage(path);
      }}
      onClose={() => {
        onClose(path);
      }}
    >
      <TabStripTab shown={shown} lifted={lifted}>
        <Tooltip>
          <TooltipTrigger asChild>
            <TabStripTrigger asChild aria-selected={shown}>
              <TabLink
                path={path}
                draggable={false}
                aria-keyshortcuts="Delete"
                onPointerDown={onPointerDown}
                onKeyDown={(event) => {
                  if (event.key === "Delete") {
                    event.preventDefault();
                    onClose(path);
                  }
                }}
                onAuxClick={(event) => {
                  if (event.button === 1) {
                    event.preventDefault();
                    onClose(path);
                  }
                }}
              >
                <FileKindIcon kind={iconKindOf(path)} tone="current" />
                <span className="truncate">{name}</span>
              </TabLink>
            </TabStripTrigger>
          </TooltipTrigger>
          <TooltipContent>{path}</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <TabStripClose
              shown={shown}
              aria-label={`Close ${name}`}
              onClick={() => {
                onClose(path);
              }}
            />
          </TooltipTrigger>
          <TooltipContent>
            <span>Close tab</span>
            {shown && <ShortcutHint id="close-tab" />}
          </TooltipContent>
        </Tooltip>
      </TabStripTab>
    </TabMenu>
  );
}
