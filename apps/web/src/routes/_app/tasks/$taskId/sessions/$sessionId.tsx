import { createFileRoute } from "@tanstack/react-router";

import { worktreePresenceQuery } from "~/lib/host-queries";

export const Route = createFileRoute("/_app/tasks/$taskId/sessions/$sessionId")(
  {
    loader: ({ context, params }) => {
      void context.queryClient
        .query(worktreePresenceQuery(params.taskId))
        .catch(() => null);
    },
  },
);
