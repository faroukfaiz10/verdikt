import type { RevealExportInput } from "@repo/sdk";
import { useIsMutating, useMutation } from "@tanstack/react-query";

import { orpc } from "~/lib/host";

export function useExportWork() {
  return useMutation({
    mutationKey: orpc.export.run.mutationKey(),
    mutationFn: () => orpc.export.run.call(),
  });
}

export function useExportRunning(): boolean {
  return useIsMutating({ mutationKey: orpc.export.run.mutationKey() }) > 0;
}

export function useRevealExport() {
  return useMutation({
    mutationKey: orpc.export.reveal.mutationKey(),
    mutationFn: (input: RevealExportInput) => orpc.export.reveal.call(input),
  });
}
