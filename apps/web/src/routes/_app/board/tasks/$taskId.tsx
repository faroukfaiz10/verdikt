import { createFileRoute } from "@tanstack/react-router";

import { memberTaskQuery } from "~/lib/host-queries";
import {
  taskViewSearchMiddlewares,
  validateTaskViewSearch,
} from "~/lib/task-view-search";

export const Route = createFileRoute("/_app/board/tasks/$taskId")({
  validateSearch: validateTaskViewSearch,
  search: { middlewares: taskViewSearchMiddlewares },
  staticData: { rightPanel: false, memberTask: true },
  shouldReload: false,
  loader: ({ context, params }) => {
    void context.queryClient
      .query(memberTaskQuery(params.taskId))
      .catch(() => null);
  },
});
