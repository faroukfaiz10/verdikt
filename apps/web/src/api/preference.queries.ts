import { useQuery } from "@tanstack/react-query";

import { preferencesQuery } from "~/lib/host-queries";

export function usePreferences() {
  return useQuery(preferencesQuery());
}
