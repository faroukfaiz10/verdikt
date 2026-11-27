import { createLazyFileRoute } from "@tanstack/react-router";

import { AppearanceContainer } from "~/features/settings/appearance.container";

export const Route = createLazyFileRoute("/settings/appearance")({
  component: AppearanceContainer,
});
