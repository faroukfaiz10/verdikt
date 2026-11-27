import { createLazyFileRoute } from "@tanstack/react-router";

import { NewSessionContainer } from "~/features/new-task/new-session.container";

export const Route = createLazyFileRoute("/_app/tasks/$taskId/new-session")({
  component: NewSessionContainer,
});
