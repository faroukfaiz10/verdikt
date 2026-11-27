import { createLazyFileRoute } from "@tanstack/react-router";

import { AboutContainer } from "~/features/settings/about.container";

export const Route = createLazyFileRoute("/settings/about")({
  component: AboutContainer,
});
