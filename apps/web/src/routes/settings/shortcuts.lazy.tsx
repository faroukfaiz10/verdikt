import { createLazyFileRoute } from "@tanstack/react-router";

import { ShortcutsContainer } from "~/features/settings/shortcuts.container";

export const Route = createLazyFileRoute("/settings/shortcuts")({
  component: ShortcutsContainer,
});
