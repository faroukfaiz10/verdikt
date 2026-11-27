import type { OpenFileInput, OpenTaskInput } from "@repo/sdk";
import { useMutation } from "@tanstack/react-query";

import { orpc } from "~/lib/host";

export function useOpenTask() {
  return useMutation({
    mutationKey: orpc.openIn.openTask.mutationKey(),
    mutationFn: (input: OpenTaskInput) => orpc.openIn.openTask.call(input),
  });
}

export function useOpenFile() {
  return useMutation({
    mutationKey: orpc.openIn.openFile.mutationKey(),
    mutationFn: (input: OpenFileInput) => orpc.openIn.openFile.call(input),
  });
}
