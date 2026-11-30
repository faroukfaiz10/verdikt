import { Link, useNavigate, useParams } from "@tanstack/react-router";

import { useAgentLaunchBlock } from "~/api/claude-code.queries";
import { type MemberTask, useMemberTask } from "~/api/member-task.queries";
import { useSyncMode } from "~/api/sync.queries";
import { useStartMemberSession } from "~/api/team.mutations";
import { HeaderPortal } from "~/components/app-shell/header-slot";
import { NotFound } from "~/components/app-shell/not-found";
import { HeaderTitle, PageHeader } from "~/components/app-shell/page";
import { LoadingIndicator } from "~/components/loading-indicator";
import { SharingPaused } from "~/components/sharing-paused";
import { Stage } from "~/components/ui/stage";
import { MemberSourceChips } from "~/features/new-task/components/member-source-chips";
import { NewTaskUnavailable } from "~/features/new-task/components/new-task-unavailable";
import { PromptBlock } from "~/features/new-task/components/prompt-block";
import { useComposer } from "~/features/new-task/hooks/use-composer";
import { useSessionArrival } from "~/features/new-task/hooks/use-session-arrival";
import {
  useSessionDraft,
  useSessionDraftActions,
} from "~/features/new-task/stores/session-drafts";
import { useSharingPause } from "~/hooks/use-sharing-pause";
import { pathOfFile } from "~/lib/dropped-file";
import { firstNameOf } from "~/lib/member-document";
import { MESSAGES } from "~/lib/messages";
import { notify } from "~/lib/notify";

const ROUTE = "/_app/board/tasks/$taskId_/new-session";

export function MemberSessionContainer() {
  const memberTaskId = useParams({
    from: ROUTE,
    select: (params) => params.taskId,
  });
  const agentLaunchBlock = useAgentLaunchBlock();
  const syncMode = useSyncMode();
  const pause = useSharingPause();
  const organisation = syncMode.data?.mode === "organisation";
  const memberTask = useMemberTask(memberTaskId, {
    follow: organisation && pause === null,
  });

  if (syncMode.data === undefined) {
    return null;
  }
  if (!organisation) {
    return <NotFound />;
  }
  if (memberTask.data === undefined) {
    return memberTask.isError ? (
      <p className="px-8 pt-7 text-body-muted">
        {MESSAGES["PAGE.NOT_LOADED"].text}
      </p>
    ) : (
      <LoadingIndicator />
    );
  }
  if (memberTask.data === null) {
    return <NotFound />;
  }
  const view = memberTask.data;

  return (
    <>
      <HeaderPortal slot="title">
        <span className="flex min-w-0 items-center gap-1.5">
          <Link
            to="/board/tasks/$taskId"
            params={{ taskId: memberTaskId }}
            title={`Open ${view.member.name}'s task: ${view.task.title}`}
            className="app-no-drag min-w-0 truncate rounded-sm text-intro-muted hover:text-foreground"
          >
            {view.task.title}
          </Link>
          <span
            aria-hidden="true"
            className="shrink-0 text-intro-muted text-muted-foreground/50"
          >
            /
          </span>
          <HeaderTitle tone="current">New session</HeaderTitle>
        </span>
      </HeaderPortal>
      {view.task.archivedAt !== null ? (
        <NewTaskUnavailable
          reason={`${firstNameOf(view.member.name)} archived this task, so no session starts from its documents.`}
        />
      ) : agentLaunchBlock !== null ? (
        <NewTaskUnavailable reason={agentLaunchBlock} />
      ) : pause === null ? (
        <MemberSessionForm view={view} />
      ) : (
        <SharingPaused
          title={`${firstNameOf(view.member.name)}'s task is paused`}
          pause={pause}
          place="page"
          about="member"
        />
      )}
    </>
  );
}

function MemberSessionForm({ view }: { view: MemberTask }) {
  const memberTaskId = view.task.taskId;
  const memberName = view.member.name;
  const navigate = useNavigate();
  const arrive = useSessionArrival();
  const startSession = useStartMemberSession();
  const prompt = useSessionDraft(memberTaskId);
  const draft = useSessionDraftActions();
  const composer = useComposer({
    prompt,
    onLaunch: (start) => {
      draft.clear(memberTaskId);
      arrive({
        at: { taskId: start.id, sessionId: start.session.id },
        send: async () =>
          startSession.mutateAsync({ ...start, memberTaskId, memberName }),
        refused: {
          code: "TASK.NOT_CREATED",
          restore: () => {
            draft.restore(memberTaskId, prompt);
          },
          back: () => {
            void navigate({
              to: "/board/tasks/$taskId/new-session",
              params: { taskId: memberTaskId },
              replace: true,
            });
          },
        },
      });
    },
    onClose: () => {
      void navigate({
        to: "/board/tasks/$taskId",
        params: { taskId: memberTaskId },
      });
    },
  });

  return (
    <Stage>
      <div className="px-8">
        <div className="mx-auto w-full max-w-170">
          <div className="text-center">
            <PageHeader
              scale="prompt"
              title="New session"
              description={
                <>
                  From {memberName}&apos;s{" "}
                  <span className="text-foreground">{view.task.title}</span>, as
                  a task of yours
                </>
              }
            />
          </div>
          <PromptBlock
            header={
              <MemberSourceChips
                memberName={memberName}
                taskTitle={view.task.title}
                documentCount={view.documents.length}
              />
            }
            prompt={prompt}
            onPromptChange={(text) => {
              draft.change(memberTaskId, text);
            }}
            placeholder={`What should Claude do with ${firstNameOf(memberName)}'s documents?`}
            skills={composer.skills.skills}
            onSkillListOpen={composer.skills.reread}
            pathOfFile={pathOfFile}
            onNoPath={() => {
              notify("DROP.NO_PATH");
            }}
            canLaunch={composer.canLaunch}
            onLaunch={composer.launch}
            menus={composer.menus}
          />
          {composer.note}
        </div>
      </div>
    </Stage>
  );
}
