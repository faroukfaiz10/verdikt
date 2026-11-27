import { useQuery } from "@tanstack/react-query";

import { sessionScreenQuery } from "~/lib/host-queries";

export function useLastSessionScreen(
  sessionId: string,
  { enabled }: { enabled: boolean },
): string | null {
  const { data } = useQuery({ ...sessionScreenQuery(sessionId), enabled });
  return data?.screen ?? null;
}
