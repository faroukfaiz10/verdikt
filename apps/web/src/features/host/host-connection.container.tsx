import { HostConnectionBanner } from "~/features/host/components/host-connection-banner";
import { useHostConnectionStatus } from "~/hooks/use-host-connection-status";
import { restartHost } from "~/lib/host";

export function HostConnectionContainer() {
  return (
    <HostConnectionBanner
      status={useHostConnectionStatus()}
      onRestart={restartHost}
    />
  );
}
