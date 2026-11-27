import { createLazyFileRoute } from "@tanstack/react-router";

import { NewTaskContainer } from "~/features/new-task/new-task.container";

export const Route = createLazyFileRoute("/_app/new-task")({
  component: NewTaskContainer,
});
