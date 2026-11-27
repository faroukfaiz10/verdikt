import { useQuery, useQueryClient } from "@tanstack/react-query";

import {
  accessLinkQuery,
  devicesQuery,
  membersQuery,
  serverQuery,
} from "~/lib/host-queries";

export function useServer() {
  return useQuery(serverQuery());
}

export function useDevices(enabled: boolean) {
  return useQuery(devicesQuery(enabled));
}

export function useAccessLink() {
  return useQuery(accessLinkQuery());
}

export function useMembers(enabled: boolean) {
  return useQuery(membersQuery(enabled));
}

export function useRefreshMembers() {
  const queryClient = useQueryClient();
  return (): void => {
    void queryClient.invalidateQueries({ queryKey: membersQuery().queryKey });
  };
}
