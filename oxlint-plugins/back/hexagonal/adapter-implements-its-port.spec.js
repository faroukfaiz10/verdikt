import { suite } from "../../kit/cases.js";
import { adapterImplementsItsPort as rule } from "./adapter-implements-its-port.js";

const vcsFolder = "packages/core/src/modules/worktrees/adapters/vcs";

suite(rule, {
  accepts: [
    {
      title:
        "a git adapter implements the vcs port reached through the package alias",
      file: `${vcsFolder}/git-vcs.adapter.ts`,
      source: `import type { VcsPort } from "@repo/core/modules/worktrees/adapters/vcs/vcs.port";
export class GitVcsAdapter implements VcsPort {}`,
    },
    {
      title:
        "an adapter implements a port of its folder that is not named after the capability",
      file: `${vcsFolder}/git-vcs.adapter.ts`,
      source: `import { BranchReader } from "@repo/core/modules/worktrees/adapters/vcs/branch-reader.port";
export class GitVcsAdapter implements BranchReader {}`,
    },
    {
      title: "an adapter implements a port imported from the same folder",
      file: `${vcsFolder}/jj-vcs.adapter.ts`,
      source: `import { VcsPort } from "./vcs.port";
export class JjVcsAdapter implements VcsPort {}`,
    },
    {
      title: "an adapter implements a member of a namespace import of its port",
      file: `${vcsFolder}/jj-vcs.adapter.ts`,
      source: `import * as vcs from "./vcs.port";
export class JjVcsAdapter implements vcs.VcsPort {}`,
    },
    {
      title: "an adapter implements its port under an alias",
      file: `${vcsFolder}/jj-vcs.adapter.ts`,
      source: `import { VcsPort as Versioning } from "./vcs.port";
export class JjVcsAdapter implements Versioning {}`,
    },
    {
      title:
        "an adapter path written with backslashes still resolves its sibling port",
      file: "D:\\verdikt\\packages\\core\\src\\modules\\worktrees\\adapters\\vcs\\jj-vcs.adapter.ts",
      source: `import type { VcsPort } from "./vcs.port";
export class JjVcsAdapter implements VcsPort {}`,
    },
    {
      title: "an abstract base adapter implements nothing",
      file: `${vcsFolder}/base-vcs.adapter.ts`,
      source: `export abstract class BaseVcsAdapter {
  protected checkout() {}
}`,
    },
    {
      title: "an adapter placed straight under adapters/ is out of scope",
      file: "packages/core/src/modules/worktrees/adapters/scratch.adapter.ts",
      source: `export class ScratchAdapter {}`,
    },
    {
      title: "a port file inside a capability folder is not an adapter",
      file: `${vcsFolder}/vcs.port.ts`,
      source: `export class SessionLock {}
export interface VcsPort { checkout(branch: string): Promise<void>; }`,
    },
    {
      title: "one matching port among several implemented interfaces is enough",
      file: `${vcsFolder}/git-vcs.adapter.ts`,
      source: `import { VcsPort } from "./vcs.port";
import { Clock } from "../clock/clock.port";
export class GitVcsAdapter implements Clock, VcsPort {}`,
    },
  ],
  rejects: [
    {
      title: "an adapter class implements nothing at all",
      file: `${vcsFolder}/git-vcs.adapter.ts`,
      source: `export class GitVcsAdapter {
  checkout() {}
}`,
      problems: [
        {
          says: /GitVcsAdapter.*adapters\/vcs\/.*vcs\.port\.ts/s,
          line: 1,
          column: 14,
        },
      ],
    },
    {
      title: "an adapter implements a port from another module and capability",
      file: `${vcsFolder}/git-vcs.adapter.ts`,
      source: `import type { RunnerPort } from "@repo/core/modules/agents/adapters/runner/runner.port";
export class GitVcsAdapter implements RunnerPort {}`,
      problems: [{ says: /adapters\/vcs\/.*vcs\.port\.ts/s }],
    },
    {
      title:
        "an adapter implements the same capability port of a different module",
      file: `${vcsFolder}/git-vcs.adapter.ts`,
      source: `import type { VcsPort } from "@repo/core/modules/sessions/adapters/vcs/vcs.port";
export class GitVcsAdapter implements VcsPort {}`,
      problems: 1,
    },
    {
      title: "an adapter implements an interface declared in its own file",
      file: `${vcsFolder}/git-vcs.adapter.ts`,
      source: `interface VcsPort { checkout(): void; }
export class GitVcsAdapter implements VcsPort {
  checkout() {}
}`,
      problems: [{ says: /GitVcsAdapter/ }],
    },
    {
      title:
        "ports from a parent or child folder do not count and every class is checked",
      file: `${vcsFolder}/git-vcs.adapter.ts`,
      source: `import { VcsPort } from "../vcs.port";
import { Hook } from "./hooks/hook.port";
class Fetcher implements VcsPort {}
class Pusher implements Hook {}
export class GitVcsAdapter extends Fetcher {}`,
      problems: [
        { says: /Fetcher/ },
        { says: /Pusher/ },
        { says: /GitVcsAdapter/ },
      ],
    },
    {
      title: "a qualified name on a named import does not resolve",
      file: `${vcsFolder}/git-vcs.adapter.ts`,
      source: `import { VcsPort } from "./vcs.port";
export class GitVcsAdapter implements VcsPort.Remote {}`,
      problems: 1,
    },
    {
      title: "an anonymous default class gets a placeholder name",
      file: `${vcsFolder}/git-vcs.adapter.ts`,
      source: `import { Unrelated } from "./vcs.port";
export default class implements Missing {}`,
      problems: [{ says: /unnamed default class/ }],
    },
  ],
});
