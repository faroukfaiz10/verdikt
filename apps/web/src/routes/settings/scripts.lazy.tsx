import { createLazyFileRoute } from "@tanstack/react-router";

import { ScriptsContainer } from "~/features/settings/scripts.container";

export const Route = createLazyFileRoute("/settings/scripts")({
  component: ScriptsContainer,
});
