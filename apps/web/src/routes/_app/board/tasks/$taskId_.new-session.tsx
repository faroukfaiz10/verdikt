import { createFileRoute } from "@tanstack/react-router";

import { memberTaskQuery } from "~/lib/host-queries";

export const Route = createFileRoute("/_app/board/tasks/$taskId_/new-session")({
  staticData: { rightPanel: false, memberTask: true },
  shouldReload: false,
  loader: ({ context, params }) => {
    void context.queryClient
      .query(memberTaskQuery(params.taskId))
      .catch(() => null);
  },
});
