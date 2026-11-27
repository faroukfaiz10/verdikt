import { useQuery, useQueryClient } from "@tanstack/react-query";

import { openInQuery } from "~/lib/host-queries";

export function useOpenIn() {
  return useQuery(openInQuery());
}

export function useReadOpenIn() {
  const queryClient = useQueryClient();
  return () => queryClient.query({ ...openInQuery(), staleTime: "static" });
}

export function useCachedOpenIn() {
  return useQuery({ ...openInQuery(), staleTime: "static" });
}
