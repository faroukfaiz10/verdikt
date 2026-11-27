import type { Session } from "@repo/sdk";
import { exceptionCodeOf } from "@repo/sdk/electron-client";
import { useParams } from "@tanstack/react-router";

import {
  useAgentLaunchBlock,
  useClaudeModels,
} from "~/api/claude-code.queries";
import { useTurnSession } from "~/api/session.mutations";
import { useTaskList } from "~/api/task.queries";
import { HeaderPortal } from "~/components/app-shell/header-slot";
import { NotFound } from "~/components/app-shell/not-found";
import { TaskOpenIn } from "~/components/app-shell/task-open-in";
import { LoadingIndicator } from "~/components/loading-indicator";
import { NewConversationLink } from "~/components/new-conversation-link";
import { SessionFailedBar } from "~/components/session-failed-bar";
import { WakingBar } from "~/components/waking-bar";
import { ConversationNotFound } from "~/features/task-work/components/conversation-not-found";
import { SessionOffBar } from "~/features/task-work/components/session-off-bar";
import { SessionTitle } from "~/features/task-work/components/session-title";
import {
  hasWorktree,
  type TaskWithWorktree,
  WorkLine,
  WorkSwitch,
} from "~/features/task-work/components/work-switch";
import {
  useWakeAsked,
  type WakeAnswer,
} from "~/features/task-work/hooks/use-wake-asked";
import { useSessionsFailed } from "~/hooks/use-session-statuses";
import { useSessionWaking } from "~/hooks/use-session-waking";
import { MESSAGES } from "~/lib/messages";

type SessionSlots = {
  terminal: React.ReactNode;
  kept: React.ReactNode;
};

type SessionAreaProps = {
  terminal: React.ReactNode;
  bar: React.ReactNode;
};

type WakeFacts = {
  resumable: boolean;
  blocked: boolean;
  turning: boolean | null;
};

function SessionArea({ terminal, bar }: SessionAreaProps) {
  return (
    <section aria-label="Session" className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col">{terminal}</div>
      {bar}
    </section>
  );
}

function wakeAnswerOf({ resumable, blocked, turning }: WakeFacts): WakeAnswer {
  if (!resumable || turning === true) {
    return "forget";
  }
  return blocked || turning === false ? "wait" : "wake";
}

export function SessionWorkContainer(slots: SessionSlots) {
  const { taskId, sessionId } = useParams({
    from: "/_app/tasks/$taskId/sessions/$sessionId",
  });
  const taskList = useTaskList();
  if (taskList.data === undefined) {
    return taskList.isError ? (
      <WorkLine>{MESSAGES["TASKS.NOT_LOADED"].text}</WorkLine>
    ) : (
      <LoadingIndicator />
    );
  }
  const task = taskList.data.tasks.find((candidate) => candidate.id === taskId);
  const session = task?.sessions.find(
    (candidate) => candidate.id === sessionId,
  );
  if (task === undefined || session === undefined || !hasWorktree(task)) {
    return <NotFound />;
  }
  return <SessionWork task={task} session={session} {...slots} />;
}

function SessionWork({
  task,
  session,
  terminal,
  kept,
}: SessionSlots & { task: TaskWithWorktree; session: Session }) {
  const taskId = task.id;
  const sessionId = session.id;
  const turnSession = useTurnSession();
  const agentLaunchBlock = useAgentLaunchBlock();
  const models = useClaudeModels();
  const waking = useSessionWaking(sessionId);
  const sessionFailed = useSessionsFailed([session]);
  const turning = turnSession.isPending
    ? turnSession.variables.sessionId
    : null;
  const off = session.state === "off";
  const refusal =
    off && turnSession.isError && turnSession.variables.sessionId === sessionId
      ? MESSAGES[exceptionCodeOf(turnSession.error) ?? "SESSION.NOT_RESUMED"]
      : null;
  const resume = (): void => {
    turnSession.mutate({ taskId, sessionId, state: "on" });
  };
  useWakeAsked(sessionId, {
    answer: wakeAnswerOf({
      resumable: off && !session.conversationMissing,
      blocked: agentLaunchBlock !== null,
      turning: turning === null ? null : turning === sessionId,
    }),
    wake: resume,
  });
  const failure =
    refusal ??
    (task.state === "on" && sessionFailed ? MESSAGES["SESSION.FAILED"] : null);
  const barOf = (code: "SESSION.OFF" | "TASK.OFF") => {
    const hint = code === "TASK.OFF" ? "Turn on and resume" : "Resume session";
    return failure === null ? (
      <SessionOffBar
        code={code}
        resume={hint}
        disabledReason={agentLaunchBlock}
        resuming={turnSession.isPending}
        onResume={resume}
      />
    ) : (
      <SessionFailedBar
        cause={failure.text}
        taskId={task.id}
        retry={hint}
        disabledReason={agentLaunchBlock}
        retrying={turnSession.isPending}
        onRetry={resume}
      />
    );
  };
  const conversationNotFound =
    session.state === "off" && session.conversationMissing ? (
      <ConversationNotFound
        title={session.title}
        taskId={task.id}
        disabledReason={agentLaunchBlock}
        retrying={turnSession.isPending}
        onRetry={resume}
      />
    ) : null;
  return (
    <>
      <HeaderPortal slot="title">
        <SessionTitle
          taskId={task.id}
          taskTitle={task.title}
          session={session}
          hooksOff={models.data?.hooksOff === true}
        />
      </HeaderPortal>
      <HeaderPortal slot="actions">
        <TaskOpenIn taskId={taskId} />
      </HeaderPortal>
      <WorkSwitch
        task={task}
        session={{
          waking:
            waking && !off ? (
              <SessionArea terminal={kept} bar={<WakingBar />} />
            ) : null,
          newConversation: (
            <NewConversationLink
              taskId={task.id}
              disabledReason={agentLaunchBlock}
            />
          ),
        }}
        off={
          conversationNotFound ?? (
            <SessionArea terminal={terminal} bar={barOf("TASK.OFF")} />
          )
        }
        ready={
          conversationNotFound ?? (
            <SessionArea
              terminal={terminal}
              bar={off ? barOf("SESSION.OFF") : null}
            />
          )
        }
      />
    </>
  );
}
