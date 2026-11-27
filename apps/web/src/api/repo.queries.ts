import { useQuery } from "@tanstack/react-query";

import { repoListQuery } from "~/lib/host-queries";

export function useRepos() {
  return useQuery(repoListQuery());
}
