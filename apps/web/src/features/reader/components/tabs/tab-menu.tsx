import { Maximize2, X } from "lucide-react";

import { ShortcutHint } from "~/components/shortcut-hint";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from "~/components/ui/context-menu";

type TabMenuProps = {
  children: React.ReactNode;
  onOpenFullPage: () => void;
  onClose: () => void;
};

export function TabMenu({ children, onOpenFullPage, onClose }: TabMenuProps) {
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onSelect={onOpenFullPage}>
          <Maximize2 aria-hidden="true" />
          Open full page
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem onSelect={onClose}>
          <X aria-hidden="true" />
          Close
          <ContextMenuShortcut>
            <ShortcutHint id="close-tab" form="text" />
          </ContextMenuShortcut>
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}
