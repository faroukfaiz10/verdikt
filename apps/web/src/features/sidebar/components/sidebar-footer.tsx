import { Link } from "@tanstack/react-router";
import { HardDrive } from "lucide-react";
import type { ReactNode } from "react";

import { OrganisationTile } from "~/components/organisation-tile";
import { UploadingSpinner } from "~/components/uploading-spinner";
import { cn } from "~/lib/cn";
import { formatPercent } from "~/lib/format";
import { SYNC_STATUS_LABELS } from "~/lib/sync-status-labels";

export type SidebarFooterStatus =
  | { state: "uploading"; percent: number }
  | { state: "syncing" | "synced" | "offline" | "paused" };

type SidebarFooterProps =
  | { mode: "solo"; action?: ReactNode }
  | {
      mode: "connected";
      organisation: string;
      server: string;
      status: SidebarFooterStatus | null;
    };

const FOOTER_CLASS =
  "flex h-11 shrink-0 items-center gap-2 border-t border-sidebar-border px-3";

export function SidebarFooter(props: SidebarFooterProps) {
  if (props.mode === "solo") {
    return (
      <footer className={FOOTER_CLASS}>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <HardDrive
            aria-hidden="true"
            className="size-3.5 shrink-0 text-muted-foreground"
          />
          <span className="truncate text-note-muted">Only copy is local</span>
          {props.action}
        </div>
      </footer>
    );
  }
  const { organisation, server, status } = props;
  return (
    <footer className={FOOTER_CLASS}>
      <Link
        to="/settings/organization"
        className="-ml-1 flex min-w-0 flex-1 items-center gap-2 rounded-md p-1 text-left hover:bg-sidebar-accent"
      >
        <OrganisationTile name={organisation} />
        <span className="min-w-0 flex-1 truncate text-row font-medium">
          {organisation}
        </span>
        {status !== null && (
          <span
            data-sync={status.state}
            title={`Connected to ${server}`}
            className="flex shrink-0 items-center gap-1.5 text-label font-normal text-muted-foreground"
          >
            <SyncStatusNote status={status} />
          </span>
        )}
      </Link>
    </footer>
  );
}

function SyncStatusNote({ status }: { status: SidebarFooterStatus }) {
  if (status.state === "uploading") {
    return (
      <>
        <UploadingSpinner className="size-3" />
        <span className="tabular-nums">
          {SYNC_STATUS_LABELS.uploading} {formatPercent(status.percent / 100)}
        </span>
      </>
    );
  }
  return (
    <>
      <span
        aria-hidden="true"
        className="flex size-3 items-center justify-center"
      >
        {status.state === "syncing" ? (
          <UploadingSpinner className="size-3" />
        ) : (
          <span
            className={cn(
              "size-1.5 rounded-full bg-current",
              status.state === "synced" ? "text-success" : "text-warning",
            )}
          />
        )}
      </span>
      {status.state === "syncing" || status.state === "synced" ? (
        <span
          data-widest={SYNC_STATUS_LABELS.syncing}
          className="inline-grid after:invisible after:[grid-area:1/1] after:content-[attr(data-widest)]"
        >
          <span className="[grid-area:1/1]">
            {SYNC_STATUS_LABELS[status.state]}
          </span>
        </span>
      ) : (
        SYNC_STATUS_LABELS[status.state]
      )}
    </>
  );
}
