import type { HostConnectionStatus } from "@repo/sdk/electron-client";
import { LoaderCircle, OctagonAlert } from "lucide-react";
import { useEffect, useState } from "react";

import { BannerPortal } from "~/components/app-shell/banner-slot";
import { Banner } from "~/components/ui/banner";
import { MESSAGES, type MessageCode } from "~/lib/messages";

type Waiting = Exclude<HostConnectionStatus, "connected" | "lost">;

const waitingNotices: Record<Waiting, { code: MessageCode; afterMs: number }> =
  {
    connecting: { code: "HOST.STARTING_SLOWLY", afterMs: 10_000 },
    reconnecting: { code: "HOST.RECONNECTING", afterMs: 2000 },
    restarting: { code: "HOST.RESTARTING", afterMs: 0 },
  };

type HostConnectionBannerProps = {
  status: HostConnectionStatus;
  onRestart: () => void;
};

type Shown = Waiting | "lost" | null;

function isWaiting(status: HostConnectionStatus): status is Waiting {
  return status !== "connected" && status !== "lost";
}

function useShownStatus(status: HostConnectionStatus): Shown {
  const [previous, setPrevious] = useState(status);
  const [delayOver, setDelayOver] = useState(false);

  if (previous !== status) {
    setPrevious(status);
    setDelayOver(false);
  }

  useEffect(() => {
    if (!isWaiting(status)) {
      return undefined;
    }
    const timer = setTimeout(() => {
      setDelayOver(true);
    }, waitingNotices[status].afterMs);
    return () => {
      clearTimeout(timer);
    };
  }, [status]);

  if (status === "lost") {
    return "lost";
  }
  if (
    isWaiting(status) &&
    (delayOver || waitingNotices[status].afterMs === 0)
  ) {
    return status;
  }
  return null;
}

export function HostConnectionBanner({
  status,
  onRestart,
}: HostConnectionBannerProps) {
  const shown = useShownStatus(status);
  const waiting = shown === null || shown === "lost" ? null : shown;
  const stopped = MESSAGES["HOST.STOPPED"];

  return (
    <BannerPortal>
      <div role="status" className="contents">
        {waiting !== null && (
          <Banner
            tone="muted"
            icon={
              <LoaderCircle
                aria-hidden="true"
                className="animate-spin text-muted-foreground motion-reduce:animate-pulse!"
              />
            }
            title={MESSAGES[waitingNotices[waiting].code].text}
          />
        )}
      </div>
      {shown === "lost" && (
        <Banner
          tone="destructive"
          role="alert"
          icon={
            <OctagonAlert aria-hidden="true" className="text-destructive" />
          }
          title={stopped.text}
          detail={stopped.detail}
          actions={[{ label: stopped.action, onClick: onRestart }]}
        />
      )}
    </BannerPortal>
  );
}
