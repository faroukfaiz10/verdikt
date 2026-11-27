import type { IssuedAccessLink } from "@repo/sdk";
import { useEffect, useEffectEvent, useRef } from "react";

import { useRevokeAccessLink } from "~/api/server.mutations";
import { notify } from "~/lib/notify";

type IssuedLink = {
  keep: () => void;
  release: () => void;
};

export function useIssuedLink(
  issue: () => Promise<IssuedAccessLink>,
  onRefused: (error: unknown) => void,
): IssuedLink {
  const revoke = useRevokeAccessLink();
  const issuing = useRef<Promise<IssuedAccessLink> | null>(null);
  const kept = useRef(false);
  const closed = useRef(false);

  const withdraw = (pending: Promise<IssuedAccessLink>): void => {
    pending.then(
      (link) =>
        revoke.mutateAsync({ linkId: link.id }).catch(() => {
          notify("ACCESS_LINK.NOT_REVOKED");
        }),
      () => undefined,
    );
  };

  const open = useEffectEvent(() => {
    const pending = issue();
    issuing.current = pending;
    closed.current = false;
    pending.catch(onRefused);
    return () => {
      closed.current = true;
      if (!kept.current) {
        withdraw(pending);
      }
    };
  });
  useEffect(() => open(), []);

  return {
    keep: () => {
      kept.current = true;
    },
    release: () => {
      kept.current = false;
      if (closed.current && issuing.current !== null) {
        withdraw(issuing.current);
      }
    },
  };
}
