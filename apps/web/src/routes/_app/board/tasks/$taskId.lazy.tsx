import { createLazyFileRoute } from "@tanstack/react-router";

import { MemberTaskContainer } from "~/features/task-view/member-task.container";

export const Route = createLazyFileRoute("/_app/board/tasks/$taskId")({
  component: MemberTaskContainer,
});
