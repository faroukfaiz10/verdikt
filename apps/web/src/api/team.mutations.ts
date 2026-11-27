import type { SharedFolder, SharedFolders, TaskList } from "@repo/sdk";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { orpc } from "~/lib/host";
import { sharedFoldersQuery, taskListQuery } from "~/lib/host-queries";
import { optimisticMutation } from "~/lib/optimistic-mutation";
import { creatingTask, type NewTask } from "~/lib/task-cache";

type NewMemberSession = NewTask & {
  memberTaskId: string;
  memberName: string;
};

function linkOf({ id, memberTaskId, memberName }: NewMemberSession) {
  return { taskId: id, memberTaskId, memberName } satisfies SharedFolder;
}

export function useStartMemberSession() {
  const queryClient = useQueryClient();
  const mutationKey = orpc.team.startSession.mutationKey();
  const link = optimisticMutation(queryClient, {
    queryKey: sharedFoldersQuery().queryKey,
    mutationKey,
    call: (start: NewMemberSession) =>
      orpc.team.startSession.call({
        id: start.id,
        prompt: start.prompt,
        repoId: start.repoId,
        session: start.session,
        memberTaskId: start.memberTaskId,
      }),
    apply: (shared: SharedFolders, start) => ({
      folders: [...shared.folders, linkOf(start)],
    }),
    revert: (shared, { input }) => ({
      folders: shared.folders.filter((folder) => folder.taskId !== input.id),
    }),
  });
  const task = optimisticMutation(queryClient, {
    queryKey: taskListQuery().queryKey,
    mutationKey,
    call: (start: NewMemberSession) => link.mutationFn(start),
    apply: (list: TaskList, start) => ({
      tasks: [creatingTask(start), ...list.tasks],
    }),
    revert: (list, { input }) => ({
      tasks: list.tasks.filter((created) => created.id !== input.id),
    }),
  });
  return useMutation({
    ...task,
    onSettled: () => {
      task.onSettled();
      link.onSettled();
    },
  });
}
