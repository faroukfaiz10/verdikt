import { createFileRoute } from "@tanstack/react-router";

import { agentInstructionQuery } from "~/lib/host-queries";
import { loadQuery } from "~/lib/load-query";

export const Route = createFileRoute("/settings/agents")({
  loader: ({ context }) =>
    loadQuery(context.queryClient, {
      ...agentInstructionQuery(),
      staleTime: "static",
    }),
});
