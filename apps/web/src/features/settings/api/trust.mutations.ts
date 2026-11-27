import { useMutation, useQueryClient } from "@tanstack/react-query";

import { orpc } from "~/lib/host";
import { trustedReposQuery } from "~/lib/host-queries";

export function useRevokeTrust() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: orpc.script.revoke.mutationKey(),
    mutationFn: (repoId: string) => orpc.script.revoke.call({ repoId }),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: trustedReposQuery().queryKey,
        }),
        queryClient.invalidateQueries({ queryKey: orpc.script.get.key() }),
      ]),
  });
}
