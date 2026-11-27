import { createLazyFileRoute } from "@tanstack/react-router";

import { BoardContainer } from "~/features/board/board.container";

export const Route = createLazyFileRoute("/_app/board/")({
  component: BoardContainer,
});
