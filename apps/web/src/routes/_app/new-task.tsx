import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/new-task")({
  staticData: { title: "New task", rightPanel: false },
});
