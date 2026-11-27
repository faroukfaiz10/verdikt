import { createLazyFileRoute } from "@tanstack/react-router";

import { TaskWorkContainer } from "~/features/task-work/task-work.container";
import { TaskShellContainer } from "~/features/terminal/task-shell.container";

export const Route = createLazyFileRoute("/_app/tasks/$taskId/work")({
  component: Work,
});

function Work() {
  return <TaskWorkContainer shell={<TaskShellContainer />} />;
}
