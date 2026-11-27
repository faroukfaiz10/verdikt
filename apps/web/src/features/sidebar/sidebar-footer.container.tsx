import type { SyncStatus } from "@repo/sdk";

import { useServer } from "~/api/server.queries";
import { useSyncStatus } from "~/api/sync.queries";
import { ExportButton } from "~/components/export-button";
import {
  SidebarFooter,
  type SidebarFooterStatus,
} from "~/features/sidebar/components/sidebar-footer";
import { useExport } from "~/hooks/use-export";
import { useShownUnreachable } from "~/hooks/use-shown-unreachable";

function footerStatus(status: SyncStatus): SidebarFooterStatus | null {
  if (status.state === "uploading") {
    return { state: "uploading", percent: status.percent };
  }
  if (status.state === "solo") {
    return null;
  }
  return { state: status.state };
}

export function SidebarFooterContainer() {
  const server = useServer();
  const work = useExport();
  const status = useSyncStatus(footerStatus).data ?? null;
  const offline = useShownUnreachable(
    status?.state === "offline" ? "unreachable" : "reachable",
  );
  if (server.data === undefined) {
    return null;
  }
  const { connection } = server.data;
  if (connection === null) {
    return (
      <SidebarFooter
        mode="solo"
        action={
          <ExportButton
            placement="footer"
            pending={work.pending}
            onExport={work.run}
          />
        }
      />
    );
  }
  return (
    <SidebarFooter
      mode="connected"
      organisation={connection.organisation.name}
      server={connection.server.host}
      status={
        status?.state === "offline" && !offline ? { state: "synced" } : status
      }
    />
  );
}
