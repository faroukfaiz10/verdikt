import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, expect, it, vi } from "vitest";

import { useDisconnect } from "~/api/sync.mutations";
import { serverQuery, syncModeQuery } from "~/lib/host-queries";

const host = vi.hoisted(() => ({
  disconnect: vi.fn<() => Promise<unknown>>(),
}));

vi.mock("~/lib/host", async () => {
  const { createTanstackQueryUtils } = await import("@orpc/tanstack-query");
  const client = {
    server: { get: () => Promise.resolve(null) },
    sync: {
      mode: () => Promise.resolve({ mode: "solo" }),
      disconnect: () => host.disconnect(),
    },
  };
  return { orpc: createTanstackQueryUtils(client as never) };
});

let queryClient: QueryClient;

beforeEach(() => {
  host.disconnect.mockReset();
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  queryClient.setQueryData(serverQuery().queryKey, { connection: null });
  queryClient.setQueryData(syncModeQuery().queryKey, { mode: "organisation" });
});

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

function stale(): boolean[] {
  return [serverQuery().queryKey, syncModeQuery().queryKey].map(
    (queryKey) => queryClient.getQueryState(queryKey)?.isInvalidated ?? false,
  );
}

it.each([
  ["answers", () => Promise.resolve(null)],
  ["fails", () => Promise.reject(new Error("refused"))],
])("reads the server state again once the host %s", async (_name, answer) => {
  host.disconnect.mockImplementation(answer);
  const { result } = renderHook(() => useDisconnect(), { wrapper });

  await act(async () => {
    await result.current.mutateAsync().catch(() => undefined);
  });

  expect(host.disconnect).toHaveBeenCalledOnce();
  expect(stale()).toEqual([true, true]);
});
