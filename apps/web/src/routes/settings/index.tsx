import { createFileRoute, redirect } from "@tanstack/react-router";

import { lastSettingsSection, settingsPath } from "~/lib/settings-section";

export const Route = createFileRoute("/settings/")({
  beforeLoad: () => {
    throw redirect({ to: settingsPath(lastSettingsSection()), replace: true });
  },
});
