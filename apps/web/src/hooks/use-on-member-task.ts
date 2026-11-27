import { useMatches } from "@tanstack/react-router";

export function useOnMemberTask(): boolean {
  return useMatches({
    select: (matches) => matches.at(-1)?.staticData.memberTask === true,
  });
}
