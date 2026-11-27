import { createLazyFileRoute } from "@tanstack/react-router";

import { MemberSessionContainer } from "~/features/new-task/member-session.container";

export const Route = createLazyFileRoute(
  "/_app/board/tasks/$taskId_/new-session",
)({
  component: MemberSessionContainer,
});
