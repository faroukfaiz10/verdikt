import { createLazyFileRoute } from "@tanstack/react-router";

import { JoinContainer } from "~/features/server/join.container";

export const Route = createLazyFileRoute("/join")({
  component: JoinContainer,
});
