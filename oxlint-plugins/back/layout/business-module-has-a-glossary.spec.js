import { suite } from "../../kit/cases.js";
import { businessModuleHasAGlossary as rule } from "./business-module-has-a-glossary.js";
import { plantModules } from "./module-sandbox.js";

const { inCore, inApp } = plantModules({
  modules: ["sessions", "worktrees", "agents", "terminal", "health"],
  files: {
    "sessions/domain/session/session.aggregate.ts": "",
    "sessions/GLOSSARY.md": "# Sessions\n",
    "worktrees/database/worktree/worktree.repository.ts": "",
    "worktrees/GLOSSARY.md": "# Worktrees\n",
    "agents/domain/agent/agent.aggregate.ts": "",
    "terminal/adapters/terminal/terminal.port.ts":
      'export const TERMINAL_PORT = Symbol("terminal");\n',
    "../../../../GLOSSARY-MAP.md":
      "# Glossary Map\n\n## Contexts\n\n- [Sessions](./packages/core/src/modules/sessions/GLOSSARY.md): one run of an agent\n",
  },
});
const source = "export class AnyModule {}";

suite(rule, {
  accepts: [
    {
      title: "a business module whose glossary the map links",
      file: inCore("sessions/sessions.module.ts"),
      source,
    },
    {
      title: "a technical module without a glossary",
      file: inCore("terminal/terminal.module.ts"),
      source,
    },
    {
      title: "an exempt platform module without a glossary",
      file: inCore("health/health.module.ts"),
      source,
    },
    {
      title: "a file of a business module that is not its module file",
      file: inCore("agents/domain/agent/agent.aggregate.ts"),
      source,
    },
    {
      title: "an app module outside packages/core",
      file: inApp("agents/agents.module.ts"),
      source,
    },
  ],
  rejects: [
    {
      title: "a business module with no glossary",
      file: inCore("agents/agents.module.ts"),
      source,
      problems: [{ says: /no `GLOSSARY\.md`/ }],
    },
    {
      title: "a business module whose glossary the map leaves out",
      file: inCore("worktrees/worktrees.module.ts"),
      source,
      problems: [{ says: /does not point to the glossary/ }],
    },
  ],
});
