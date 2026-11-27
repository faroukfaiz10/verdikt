import type { ArchivedList as Archived } from "@repo/sdk";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useDeferredValue, useEffect } from "react";

import { useAgentLaunchBlock } from "~/api/claude-code.queries";
import { HeaderPortal } from "~/components/app-shell/header-slot";
import { HeaderTitle } from "~/components/app-shell/page";
import { ErrorLine } from "~/components/error-line";
import { LoadingIndicator } from "~/components/loading-indicator";
import { ArchivedEmpty } from "~/features/archived/components/archived-empty";
import { ArchivedList } from "~/features/archived/components/archived-list";
import type { RowRestore } from "~/features/archived/components/archived-row";
import { ArchivedSearch } from "~/features/archived/components/archived-search";
import {
  archivedRows,
  prepareWhenIdle,
} from "~/features/archived/lib/archived-rows";
import { sessionRestoreTarget, useRestore } from "~/hooks/use-restore";
import { archivedQuery } from "~/lib/host-queries";
import { MESSAGES } from "~/lib/messages";
import { formatCount } from "~/lib/number-format";

function ArchivedBody({
  archived,
  query,
}: {
  archived: Archived;
  query: string;
}) {
  const restore = useRestore();
  const rowRestore: RowRestore = {
    blockReason: useAgentLaunchBlock(),
    onRestore: (row) => {
      if (row.kind === "task") {
        restore({ kind: "task", taskId: row.task.id, title: row.task.title });
        return;
      }
      const { session } = row;
      restore(
        sessionRestoreTarget(
          { id: session.taskId, title: session.taskTitle },
          session,
        ),
      );
    },
  };
  const rows = archivedRows(archived, query);
  return rows.length === 0 ? (
    <ArchivedEmpty query={query} />
  ) : (
    <ArchivedList rows={rows} restore={rowRestore} />
  );
}

export function ArchivedContainer() {
  const query = useSearch({
    from: "/_app/archived",
    select: (search) => search.aq,
  });
  const deferredQuery = useDeferredValue(query);
  const navigate = useNavigate();
  const archived = useQuery(archivedQuery());
  const data = archived.data ?? null;

  useEffect(() => (data === null ? undefined : prepareWhenIdle(data)), [data]);

  return (
    <main
      aria-label="Archived"
      className="flex h-full min-w-0 flex-1 flex-col bg-background"
    >
      <HeaderPortal slot="title">
        <HeaderTitle tone="current">Archived</HeaderTitle>
        {data !== null && (
          <span className="text-count-muted tabular-nums">
            {formatCount(data.tasks.length + data.sessions.length)}
          </span>
        )}
      </HeaderPortal>
      <HeaderPortal slot="actions">
        <ArchivedSearch
          query={query}
          onChange={(aq) => {
            void navigate({
              to: "/archived",
              search: (search) => ({ ...search, aq }),
              replace: true,
            });
          }}
        />
      </HeaderPortal>
      {data !== null ? (
        <ArchivedBody archived={data} query={deferredQuery} />
      ) : archived.isError ? (
        <div className="px-4 py-3">
          <ErrorLine
            id="archived-error"
            text={MESSAGES["ARCHIVED.NOT_LOADED"].text}
          />
        </div>
      ) : (
        <LoadingIndicator />
      )}
    </main>
  );
}
