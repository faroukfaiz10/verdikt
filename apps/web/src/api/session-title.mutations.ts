import type { TaskList } from "@repo/sdk";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { orpc } from "~/lib/host";
import { taskListQuery } from "~/lib/host-queries";
import { optimisticMutation } from "~/lib/optimistic-mutation";
import { withNewTitle, withOldTitle } from "~/lib/title-cache";

export type SessionRename = {
  taskId: string;
  sessionId: string;
  title: string;
};

export function useRenameSession() {
  const queryClient = useQueryClient();
  return useMutation(
    optimisticMutation(queryClient, {
      queryKey: taskListQuery().queryKey,
      mutationKey: orpc.session.rename.mutationKey(),
      call: async ({ sessionId, title }: SessionRename): Promise<null> =>
        orpc.session.rename.call({ sessionId, title }),
      apply: (list: TaskList, rename) => withNewTitle(list, rename),
      revert: withOldTitle,
    }),
  );
}
