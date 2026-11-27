import type { ServerConnection } from "@repo/sdk";
import { exceptionCodeOf } from "@repo/sdk/electron-client";
import { useEffect, useEffectEvent, useState } from "react";

import { useCheckServer } from "~/api/server.mutations";
import { useServer } from "~/api/server.queries";
import { notify } from "~/lib/notify";

const noticedErrors = new WeakSet<object>();
const noticedConnections = new WeakSet<ServerConnection>();

function noticeSessionEnded(
  error: unknown,
  connection: ServerConnection | null,
): void {
  if (
    connection === null ||
    typeof error !== "object" ||
    error === null ||
    exceptionCodeOf(error) !== "SERVER.SESSION_ENDED" ||
    noticedErrors.has(error) ||
    noticedConnections.has(connection)
  ) {
    return;
  }
  noticedErrors.add(error);
  noticedConnections.add(connection);
  notify("SERVER.SESSION_ENDED", {
    organisation: connection.organisation.name,
  });
}

export function useServerCheck(showsChecking: boolean): {
  check: () => void;
  checking: boolean;
} {
  const server = useServer();
  const { check, checking } = useCheckServer(showsChecking);
  const connection = server.data?.connection ?? null;
  return {
    checking,
    check: () => {
      if (connection === null) {
        return;
      }
      check({
        onError: (error) => {
          noticeSessionEnded(error, connection);
        },
      });
    },
  };
}

export function useSessionEndedNotice(error: unknown): void {
  const server = useServer();
  const connection = server.data?.connection ?? null;
  const [lastConnection, setLastConnection] = useState(connection);

  if (connection !== null && connection !== lastConnection) {
    setLastConnection(connection);
  }

  const notice = useEffectEvent((failure: unknown) => {
    noticeSessionEnded(failure, connection ?? lastConnection);
  });

  useEffect(() => {
    notice(error);
  }, [error]);
}
