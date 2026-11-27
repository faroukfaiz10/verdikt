import { lazy, Suspense, useEffect, useEffectEvent } from "react";

import { useServer } from "~/api/server.queries";
import { BannerPortal } from "~/components/app-shell/banner-slot";
import { useWindowFocus } from "~/features/server/hooks/use-window-focus";
import { useServerCheck } from "~/hooks/use-server-check";
import { useSharingPause } from "~/hooks/use-sharing-pause";

const LazyCompatibilityBanner = lazy(loadCompatibilityBanner);

export function ServerCompatibilityContainer() {
  const connected = (useServer().data?.connection ?? null) !== null;
  const { check, checking } = useServerCheck();
  const pause = useSharingPause();

  const checkOnceConnected = useEffectEvent(check);

  useWindowFocus(check);

  useEffect(() => {
    if (connected) {
      checkOnceConnected();
    }
  }, [connected]);

  return (
    <BannerPortal>
      <div className="contents">
        {pause !== null && (
          <Suspense fallback={null}>
            <LazyCompatibilityBanner
              pause={pause}
              checking={checking}
              onCheck={check}
            />
          </Suspense>
        )}
      </div>
    </BannerPortal>
  );
}

async function loadCompatibilityBanner() {
  const { CompatibilityBanner } =
    await import("~/features/server/components/compatibility-banner");
  return { default: CompatibilityBanner };
}
