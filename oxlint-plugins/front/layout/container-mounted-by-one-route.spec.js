import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after } from "node:test";

import { suite } from "../../kit/cases.js";
import { containerMountedByOneRoute as rule } from "./container-mounted-by-one-route.js";

const workspace = mkdtempSync(join(tmpdir(), "verdikt-route-mounts-"));
after(() => rmSync(workspace, { recursive: true, force: true }));

const webSource = join(workspace, "apps/web/src");
const companionSource = join(workspace, "apps/companion/panel/src");

const routeTree = {
  [join(webSource, "main.tsx")]:
    'import { routeTree } from "./routeTree.gen";\n',
  [join(webSource, "routes/__root.tsx")]:
    'import { Outlet } from "@tanstack/react-router";\n',
  [join(webSource, "routes/sessions.tsx")]: [
    'import { SessionsContainer } from "~/features/sessions/sessions.container";',
    "export const warm = () => import('~/features/sessions/sessions.container.tsx');",
  ].join("\n"),
  [join(webSource, "routes/_signed-in/flows/index.tsx")]:
    "import { FlowsContainer } from '~/features/flows/flows.container.tsx';\n",
  [join(webSource, "routes/artefacts.tsx")]:
    'const Page = lazy(() => import( "~/features/artefacts/artefacts.container"));\n',
  [join(webSource, "routes/comments.spec.tsx")]:
    'import { CommentsContainer } from "~/features/comments/comments.container";\n',
  [join(webSource, "routes/worktrees/active.tsx")]:
    'import { WorktreesContainer } from "~/features/worktrees/worktrees.container";\n',
  [join(webSource, "routes/worktrees/archived.tsx")]:
    'export { WorktreesContainer } from "~/features/worktrees/worktrees.container";\n',
  [join(webSource, "routes/worktrees/readme.md")]:
    'import { WorktreesContainer } from "~/features/worktrees/worktrees.container";\n',
  [join(webSource, "routes/worktrees/template.tsx")]:
    "import(`~/features/worktrees/worktrees.container`);\n",
  [join(companionSource, "widget-app.tsx")]:
    'import { AgentsContainer } from "~/features/agents/agents.container";\n',
  [join(companionSource, "main.tsx")]:
    'import { TasksContainer } from "./features/tasks/tasks.container";\n',
};
for (const [file, text] of Object.entries(routeTree)) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

const source = "export const Screen = () => null;";

suite(rule, {
  cwd: "/",
  accepts: [
    {
      title: "a container mounted by exactly one route",
      file: join(webSource, "features/sessions/sessions.container.tsx"),
      source,
    },
    {
      title: "a container mounted by a route nested in subfolders",
      file: join(webSource, "features/flows/flows.container.tsx"),
      source,
    },
    {
      title: "a container mounted only through a dynamic import",
      file: join(webSource, "features/artefacts/artefacts.container.tsx"),
      source,
    },
    {
      title: "a companion container mounted by the widget app",
      file: join(companionSource, "features/agents/agents.container.tsx"),
      source,
    },
    {
      title: "a companion container mounted relatively by main",
      file: join(companionSource, "features/tasks/tasks.container.tsx"),
      source,
    },
    {
      title: "a container nested below the feature root",
      file: join(
        webSource,
        "features/sessions/components/replay/replay.container.tsx",
      ),
      source,
    },
    {
      title: "a plain module at a feature root",
      file: join(webSource, "features/sessions/session-status.ts"),
      source,
    },
    {
      title: "a container spec at a feature root",
      file: join(webSource, "features/sessions/sessions.container.spec.tsx"),
      source,
    },
    {
      title: "a Windows-style path to a mounted container",
      file: join(
        webSource,
        "features/sessions/sessions.container.tsx",
      ).replaceAll("/", "\\"),
      source,
    },
  ],
  rejects: [
    {
      title: "a container imported only by a route spec",
      file: join(webSource, "features/comments/comments.container.tsx"),
      source,
      problems: [
        {
          says: /^No route or entry file imports `features\/comments\/comments\.container\.tsx`/,
          line: 1,
          column: 1,
        },
      ],
    },
    {
      title: "a companion container nothing imports",
      file: join(companionSource, "features/notes/notes.container.tsx"),
      source,
      problems: [
        {
          says: /imports `features\/notes\/notes\.container\.tsx`, even though/,
        },
      ],
    },
    {
      title: "a container imported by two sibling routes",
      file: join(webSource, "features/worktrees/worktrees.container.tsx"),
      source,
      problems: [
        {
          says: /^`features\/worktrees\/worktrees\.container\.tsx` is imported as an entry by 2 routes: routes\/worktrees\/active\.tsx, routes\/worktrees\/archived\.tsx\./,
        },
      ],
    },
  ],
});
