import { createLazyFileRoute } from "@tanstack/react-router";

import { AgentInstructionContainer } from "~/features/settings/agent-instruction.container";

export const Route = createLazyFileRoute("/settings/agents")({
  component: AgentInstructionContainer,
});
