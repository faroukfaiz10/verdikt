import { useMutation, useQueryClient } from "@tanstack/react-query";

import { orpc } from "~/lib/host";
import { repoListQuery } from "~/lib/host-queries";

export function useAddRepo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: orpc.repo.add.mutationKey(),
    mutationFn: () => orpc.repo.add.call(),
    onSuccess: (repo) =>
      repo === null
        ? undefined
        : queryClient.invalidateQueries({
            queryKey: repoListQuery().queryKey,
          }),
  });
}
