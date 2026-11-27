import { suite } from "../../kit/cases.js";
import { moduleRootFileIsModulePrefixed as rule } from "./module-root-file-is-module-prefixed.js";
import { plantModules } from "./module-sandbox.js";

const { inCore, inApp } = plantModules({
  modules: ["worktrees", "agent-runs", "config", "health"],
});
const source = "export const defaultBranch = 'main';";
const unknownRole = (role) =>
  new RegExp(`uses the role \`${role.replaceAll(".", "\\.")}\``);

suite(rule, {
  accepts: [
    {
      title: "the module file",
      file: inCore("worktrees/worktrees.module.ts"),
      source,
    },
    {
      title: "the runner of a module that runs outside Nest",
      file: inCore("worktrees/worktrees.runner.ts"),
      source,
    },
    {
      title: "a config file in a kebab-case module",
      file: inCore("agent-runs/agent-runs.config.ts"),
      source,
    },
    {
      title: "the config file of the config module",
      file: inCore("config/config.config.ts"),
      source,
    },
    {
      title: "the spec of a root service",
      file: inCore("worktrees/worktrees.service.spec.ts"),
      source,
    },
    {
      title: "a decorators file at the root",
      file: inCore("worktrees/worktrees.decorators.ts"),
      source,
    },
    {
      title: "a file inside a module folder",
      file: inCore("worktrees/services/checkout.service.ts"),
      source,
    },
    {
      title: "a root file of an app module",
      file: inApp("worktrees/whatever.helper.ts"),
      source,
    },
    {
      title: "a root file of a directory with no module file",
      file: inCore("stale/stale.types.ts"),
      source,
    },
    {
      title: "a markdown file at the root",
      file: inCore("worktrees/README.md"),
      source,
    },
  ],
  rejects: [
    {
      title: "a types file at the root",
      file: inCore("worktrees/worktrees.types.ts"),
      source,
      problems: [{ says: unknownRole("types") }],
    },
    {
      title: "a controller at the root of a module",
      file: inCore("worktrees/worktrees.controller.ts"),
      source,
      problems: [{ says: unknownRole("controller") }],
    },
    {
      title: "a controller at the root of the health module, which has none",
      file: inCore("health/health.controller.ts"),
      source,
      problems: [{ says: unknownRole("controller") }],
    },
    {
      title: "a root file named after something else",
      file: inCore("worktrees/branch.service.ts"),
      source,
      problems: [{ says: /without starting with `worktrees\.`/ }],
    },
    {
      title: "a root spec named after something else",
      file: inCore("config/env.validation.spec.ts"),
      source,
      problems: [{ says: /without starting with `config\.`/ }],
    },
    {
      title: "a locale file at the root",
      file: inCore("worktrees/worktrees.locale.ts"),
      source,
      problems: [{ says: unknownRole("locale") }],
    },
    {
      title: "a plural near-miss of a role",
      file: inCore("worktrees/worktrees.errors.ts"),
      source,
      problems: [{ says: unknownRole("errors") }],
    },
    {
      title: "a role made of several words",
      file: inCore("worktrees/worktrees.service.extra.ts"),
      source,
      problems: [{ says: unknownRole("service.extra") }],
    },
    {
      title: "a root file with only the module name",
      file: inCore("worktrees/worktrees.ts"),
      source,
      problems: [{ says: /has no role after the module name/ }],
    },
    {
      title: "a tsx view at the root",
      file: inCore("worktrees/worktrees.view.tsx"),
      source,
      problems: [{ says: unknownRole("view") }],
    },
  ],
});
