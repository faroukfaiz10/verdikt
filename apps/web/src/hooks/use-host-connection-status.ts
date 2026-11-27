import type { HostConnectionStatus } from "@repo/sdk/electron-client";
import { useSyncExternalStore } from "react";

import { hostConnectionStatus, onHostConnectionChange } from "~/lib/host";

export function useHostConnectionStatus(): HostConnectionStatus {
  return useSyncExternalStore(onHostConnectionChange, hostConnectionStatus);
}
