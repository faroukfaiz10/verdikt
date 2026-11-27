import type { Skill } from "@repo/sdk";
import { useQuery } from "@tanstack/react-query";

import { skillListQuery } from "~/lib/host-queries";

export function useSkills(repoId: string | null): {
  skills: Skill[];
  reread: () => void;
} {
  const query = useQuery({ ...skillListQuery(repoId), retryOnMount: false });
  return {
    skills: query.data?.skills ?? [],
    reread: () => {
      if (repoId !== null) {
        void query.refetch();
      }
    },
  };
}
