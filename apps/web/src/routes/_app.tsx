import {
  createFileRoute,
  Outlet,
  redirect,
  useMatches,
} from "@tanstack/react-router";

import { useTaskRunningFeed } from "~/api/task-running.queries";
import { ArchiveConfirmContainer } from "~/features/archive/archive-confirm.container";
import { DocumentCommentsContainer } from "~/features/comments/document-comments.container";
import { PasteToAgentContainer } from "~/features/comments/paste-to-agent.container";
import { ReaderPanelContainer } from "~/features/reader/reader-panel.container";
import { ServerBannerContainer } from "~/features/server/server-banner.container";
import { QuitConfirmContainer } from "~/features/session-status/quit-confirm.container";
import { SessionStatusContainer } from "~/features/session-status/session-status.container";
import { ShellContainer } from "~/features/shell/shell.container";
import { SidebarFooterContainer } from "~/features/sidebar/sidebar-footer.container";
import { SidebarContainer } from "~/features/sidebar/sidebar.container";
import { TerminalPreloadContainer } from "~/features/terminal/terminal-preload.container";
import { useRememberLastPlace } from "~/hooks/use-remember-last-place";
import { chosenRepoOf } from "~/lib/chosen-repo";
import { guardFirstLaunch } from "~/lib/first-launch";
import {
  claudeModelsQuery,
  preferencesQuery,
  repoListQuery,
  skillListQuery,
  taskListQuery,
} from "~/lib/host-queries";
import { keepTabsInTheirTask } from "~/lib/panel-owner";
import {
  panelSearchMiddlewares,
  validatePanelSearch,
} from "~/lib/panel-search";

function taskIdOf(params: object): string | null {
  const taskId: unknown = Reflect.get(params, "taskId");
  return typeof taskId === "string" ? taskId : null;
}

function AppLayout() {
  const screen = useMatches({
    select: (matches) => matches.at(-1)?.staticData,
  });
  useRememberLastPlace();
  useTaskRunningFeed();

  return (
    <>
      <ServerBannerContainer />
      <SessionStatusContainer />
      <QuitConfirmContainer />
      <PasteToAgentContainer />
      <ArchiveConfirmContainer />
      <TerminalPreloadContainer />
      <ShellContainer
        sidebar={<SidebarContainer footer={<SidebarFooterContainer />} />}
        title={screen?.title}
        rightPanel={
          <ReaderPanelContainer comments={<DocumentCommentsContainer />} />
        }
        list={screen?.rightPanel !== false}
      >
        <Outlet />
      </ShellContainer>
    </>
  );
}

export const Route = createFileRoute("/_app")({
  validateSearch: validatePanelSearch,
  search: { middlewares: panelSearchMiddlewares },
  beforeLoad: async ({ context, params, search, cause, preload }) => {
    await guardFirstLaunch({ context });
    const next = keepTabsInTheirTask({
      taskId: taskIdOf(params),
      search,
      cause,
      preload,
    });
    if (next !== null) {
      throw redirect({ to: ".", search: next, replace: true });
    }
  },
  loader: ({ context }) => {
    void context.queryClient.query(taskListQuery()).catch(() => null);
    void context.queryClient.query(claudeModelsQuery()).catch(() => null);
    void Promise.all([
      context.queryClient.query(repoListQuery()),
      context.queryClient.query(preferencesQuery()),
    ])
      .then(([list, preferences]) => {
        const repo = chosenRepoOf(list.repos, preferences.lastRepo);
        return repo === null
          ? null
          : context.queryClient.query(skillListQuery(repo.id));
      })
      .catch(() => null);
  },
  component: AppLayout,
});
