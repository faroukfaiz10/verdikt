import { createFileRoute } from "@tanstack/react-router";

import { openInQuery } from "~/lib/host-queries";
import { loadQuery } from "~/lib/load-query";

export const Route = createFileRoute("/settings/editor")({
  loader: ({ context }) => loadQuery(context.queryClient, openInQuery()),
});
