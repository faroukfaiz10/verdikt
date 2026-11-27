import { createLazyFileRoute } from "@tanstack/react-router";

import { SettingsContainer } from "~/features/settings/settings.container";

export const Route = createLazyFileRoute("/settings")({
  component: SettingsContainer,
});
