import { createFileRoute } from "@tanstack/react-router";

import { loadSettings } from "~/lib/host-queries";

export const Route = createFileRoute("/settings")({
  loader: ({ context }) => loadSettings(context.queryClient),
});
