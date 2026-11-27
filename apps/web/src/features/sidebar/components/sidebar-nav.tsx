import type { ShortcutId } from "@repo/sdk/electron-bridge";
import { Link } from "@tanstack/react-router";
import { Archive, LayoutGrid, SquarePen } from "lucide-react";

import { ShortcutHint } from "~/components/shortcut-hint";
import { Button } from "~/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip";

type SidebarNavProps = {
  newTaskDisabledReason: string | null;
  showBoard: boolean;
};

type NavRowProps = {
  icon: React.ReactNode;
  label: string;
  disabledReason: string | null;
  to?: "/new-task" | "/board" | "/archived";
  shortcut?: ShortcutId;
};

function NavRow({ icon, label, disabledReason, to, shortcut }: NavRowProps) {
  const content = (
    <>
      {icon}
      <span className="flex-1">{label}</span>
    </>
  );
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {to === undefined || disabledReason !== null ? (
          <Button
            variant="sidebar-entry"
            size="nav-row"
            aria-disabled={disabledReason === null ? undefined : true}
          >
            {content}
          </Button>
        ) : (
          <Button asChild variant="sidebar-entry" size="nav-row">
            <Link to={to} activeOptions={{ exact: true }}>
              {content}
            </Link>
          </Button>
        )}
      </TooltipTrigger>
      <TooltipContent side="right">
        {disabledReason ?? (
          <>
            <span>{label}</span>
            {shortcut !== undefined && <ShortcutHint id={shortcut} />}
          </>
        )}
      </TooltipContent>
    </Tooltip>
  );
}

export function SidebarNav({
  newTaskDisabledReason,
  showBoard,
}: SidebarNavProps) {
  return (
    <nav aria-label="Main" className="flex shrink-0 flex-col gap-px px-2 pb-1">
      <NavRow
        icon={<SquarePen aria-hidden="true" />}
        label="New task"
        disabledReason={newTaskDisabledReason}
        to="/new-task"
        shortcut="new-task"
      />
      {showBoard && (
        <NavRow
          icon={<LayoutGrid aria-hidden="true" />}
          label="Board"
          disabledReason={null}
          to="/board"
        />
      )}
      <NavRow
        icon={<Archive aria-hidden="true" />}
        label="Archived"
        disabledReason={null}
        to="/archived"
      />
    </nav>
  );
}
