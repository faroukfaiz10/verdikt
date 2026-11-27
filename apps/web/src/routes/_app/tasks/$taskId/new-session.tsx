import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/tasks/$taskId/new-session")({
  staticData: { rightPanel: false },
});
