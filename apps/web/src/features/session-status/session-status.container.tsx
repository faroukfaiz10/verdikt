import { useLocation, useParams } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useRef } from "react";

import { useViewSession } from "~/api/session-status.mutations";
import { useSessionStatusFeed } from "~/api/session-status.queries";
import { useSessionTitleFeed } from "~/api/session-title.queries";
import {
  useSessionStatusActions,
  useSessionStatusEpoch,
} from "~/hooks/use-session-statuses";
import { useWindowFocused } from "~/hooks/use-window-focused";

const LANDING = "/";

function isDue(opening: string | null, sessionId: string | null): boolean {
  return sessionId !== null && sessionId === opening;
}

export function SessionStatusContainer() {
  useSessionStatusFeed();
  useSessionTitleFeed();
  const shown = useParams({
    strict: false,
    select: (params) => params.sessionId ?? null,
  });
  const pathname = useLocation({ select: (location) => location.pathname });
  const focused = useWindowFocused();
  const viewed = focused ? shown : null;
  const epoch = useSessionStatusEpoch();
  const { view } = useSessionStatusActions();
  const viewSession = useViewSession();

  const lastShown = useRef(shown);
  const place = useRef<{ pathname: string; from: string | null }>({
    pathname,
    from: null,
  });
  const openingDue = useRef<string | null>(null);

  useLayoutEffect(() => {
    if (pathname !== place.current.pathname) {
      place.current = { pathname, from: place.current.pathname };
    }
    if (shown !== lastShown.current) {
      lastShown.current = shown;
      openingDue.current = place.current.from === LANDING ? null : shown;
    }
    view(viewed, isDue(openingDue.current, viewed));
  }, [pathname, shown, viewed, view]);

  useLayoutEffect(() => {
    if (epoch > 0 && isDue(openingDue.current, viewed)) {
      view(viewed, true);
    }
  }, [viewed, epoch, view]);

  useEffect(() => {
    if (epoch === 0) {
      return;
    }
    const opened = isDue(openingDue.current, viewed);
    if (opened) {
      openingDue.current = null;
    }
    viewSession({ sessionId: viewed, opened });
  }, [viewed, epoch, viewSession]);

  return null;
}
