import { createLazyFileRoute } from "@tanstack/react-router";

import { FirstLaunchContainer } from "~/features/first-launch/first-launch.container";

export const Route = createLazyFileRoute("/first-launch")({
  component: FirstLaunchContainer,
});
