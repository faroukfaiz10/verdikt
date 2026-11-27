import { createLazyFileRoute } from "@tanstack/react-router";

import { TaskViewContainer } from "~/features/task-view/task-view.container";
import { TeardownQuestionContainer } from "~/features/task-work/teardown-question.container";

export const Route = createLazyFileRoute("/_app/tasks/$taskId/")({
  component: TaskView,
});

function TaskView() {
  return <TaskViewContainer question={<TeardownQuestionContainer />} />;
}
