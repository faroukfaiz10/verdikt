import type { NewerRelease } from "@repo/sdk";
import { useQuery } from "@tanstack/react-query";

import { newerReleaseQuery } from "~/lib/host-queries";

export function useNewerRelease(): NewerRelease {
  return useQuery(newerReleaseQuery()).data ?? null;
}
