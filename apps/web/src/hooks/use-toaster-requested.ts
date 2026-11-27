import { useSyncExternalStore } from "react";

import { onToasterRequested, toasterRequested } from "~/lib/notify";

export function useToasterRequested(): boolean {
  return useSyncExternalStore(onToasterRequested, toasterRequested);
}
