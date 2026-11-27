import { useEffect } from "react";

import { useServer } from "~/api/server.queries";
import { useWakeSync } from "~/api/sync.mutations";
import { type SyncUploaded, useSyncStatusFeed } from "~/api/sync.queries";
import { notify } from "~/lib/notify";
import { formatDocuments, formatTasks } from "~/lib/sync-counts";

export function SyncStatusContainer() {
  const organisation = useServer().data?.connection?.organisation.name ?? null;
  const { mutate: wake } = useWakeSync();

  useEffect(() => {
    const online = (): void => {
      wake();
    };
    window.addEventListener("online", online);
    return () => {
      window.removeEventListener("online", online);
    };
  }, [wake]);

  useSyncStatusFeed(({ tasks, documents }: SyncUploaded) => {
    if (organisation === null) {
      return;
    }
    notify("SYNC.UPLOADED", {
      tasks: formatTasks(tasks),
      documents: formatDocuments(documents),
      organisation,
    });
  });

  return null;
}
