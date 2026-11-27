import { createFileRoute } from "@tanstack/react-router";

import { landOnLastTask } from "~/lib/last-task";

export const Route = createFileRoute("/_app/")({
  loader: landOnLastTask,
});
