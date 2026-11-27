import { useMutation, useQueryClient } from "@tanstack/react-query";

import { orpc } from "~/lib/host";
import { invalidateServerState } from "~/lib/host-queries";

export function useDisconnect() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: orpc.sync.disconnect.mutationKey(),
    mutationFn: () => orpc.sync.disconnect.call(),
    onSettled: () => invalidateServerState(queryClient),
  });
}

export function useWakeSync() {
  return useMutation({
    mutationKey: orpc.sync.wake.mutationKey(),
    mutationFn: () => orpc.sync.wake.call(),
  });
}
