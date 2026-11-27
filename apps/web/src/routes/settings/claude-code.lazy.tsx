import { createLazyFileRoute } from "@tanstack/react-router";

import { ClaudeCodeContainer } from "~/features/settings/claude-code.container";

export const Route = createLazyFileRoute("/settings/claude-code")({
  component: ClaudeCodeContainer,
});
