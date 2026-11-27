import { useServer } from "~/api/server.queries";
import { ServerBanner } from "~/features/server/components/server-banner";
import { useHostConnectionStatus } from "~/hooks/use-host-connection-status";
import { useServerCheck } from "~/hooks/use-server-check";
import { useShownUnreachable } from "~/hooks/use-shown-unreachable";

export function ServerBannerContainer() {
  const status = useHostConnectionStatus();
  const server = useServer();
  const { check, checking } = useServerCheck();
  const connection = server.data?.connection ?? null;
  const shown = useShownUnreachable(connection?.link ?? null);

  if (status !== "connected" || connection === null || !shown) {
    return null;
  }
  return (
    <ServerBanner
      server={connection.server.host}
      retrying={checking}
      onRetry={check}
    />
  );
}
