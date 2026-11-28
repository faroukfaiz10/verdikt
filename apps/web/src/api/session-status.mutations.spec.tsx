import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import {
  afterEach,
  beforeEach,
  expect,
  it,
  type MockInstance,
  vi,
} from "vitest";

import type * as Mutations from "~/api/session-status.mutations";

const host = vi.hoisted(() => ({
  view: vi.fn<(input: unknown) => Promise<unknown>>(),
  markUnread: vi.fn<(input: unknown) => Promise<unknown>>(),
}));

vi.mock("~/lib/host", async () => {
  const { createTanstackQueryUtils } = await import("@orpc/tanstack-query");
  const client = {
    session: {
      view: (input: unknown) => host.view(input),
      markUnread: (input: unknown) => host.markUnread(input),
    },
  };
  return { orpc: createTanstackQueryUtils(client as never) };
});

const ONE = "0190a4c0-0000-7000-9000-000000000001";
const TWO = "0190a4c0-0000-7000-9000-000000000002";

let logged: MockInstance<typeof console.error>;
let useViewSession: typeof Mutations.useViewSession;
let useMarkSessionUnread: typeof Mutations.useMarkSessionUnread;

let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

function sent(): unknown[] {
  return host.view.mock.calls.map(([input]) => input);
}

function settled(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 20);
  });
}

beforeEach(async () => {
  vi.resetModules();
  ({ useViewSession, useMarkSessionUnread } =
    await import("~/api/session-status.mutations"));
  host.view.mockReset();
  host.markUnread.mockReset();
  queryClient = new QueryClient();
  logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

it("tells the host which session the page shows, and that it shows none", async () => {
  host.view.mockResolvedValue(null);
  const { result } = renderHook(() => useViewSession(), { wrapper });

  result.current({ sessionId: ONE, opened: false });
  result.current({ sessionId: null, opened: false });

  await vi.waitFor(() => {
    expect(sent()).toEqual([
      { sessionId: ONE, opened: false },
      { sessionId: null, opened: false },
    ]);
  });
  await settled();
  expect(sent()).toHaveLength(2);
  expect(logged).not.toHaveBeenCalled();
});

it("logs a send the host refused and sends the viewed session once more", async () => {
  const refusal = new Error("the host is busy");
  host.view.mockRejectedValueOnce(refusal).mockResolvedValue(null);
  const { result } = renderHook(() => useViewSession(), { wrapper });

  result.current({ sessionId: ONE, opened: false });

  await vi.waitFor(() => {
    expect(sent()).toEqual([
      { sessionId: ONE, opened: false },
      { sessionId: ONE, opened: false },
    ]);
  });
  expect(logged).toHaveBeenCalledWith(expect.any(String), refusal);
});

it("tells the host the page shows no session only while the host may hold one", async () => {
  host.view.mockResolvedValue(null);
  const { result } = renderHook(() => useViewSession(), { wrapper });

  result.current({ sessionId: null, opened: false });
  await settled();
  result.current({ sessionId: ONE, opened: false });
  result.current({ sessionId: null, opened: false });
  await settled();
  result.current({ sessionId: null, opened: false });
  await settled();

  expect(sent()).toEqual([
    { sessionId: ONE, opened: false },
    { sessionId: null, opened: false },
  ]);
});

it("tells the host the page shows no session again once telling it so failed", async () => {
  const refusal = new Error("the host is gone");
  host.view
    .mockResolvedValueOnce(null)
    .mockRejectedValueOnce(refusal)
    .mockRejectedValueOnce(refusal)
    .mockResolvedValue(null);
  const { result } = renderHook(() => useViewSession(), { wrapper });

  result.current({ sessionId: ONE, opened: false });
  await settled();
  result.current({ sessionId: null, opened: false });
  await settled();
  result.current({ sessionId: null, opened: false });
  await settled();
  result.current({ sessionId: null, opened: false });
  await settled();

  expect(sent()).toEqual([
    { sessionId: ONE, opened: false },
    { sessionId: null, opened: false },
    { sessionId: null, opened: false },
    { sessionId: null, opened: false },
  ]);
});

it("sends once more only once, logging each refusal", async () => {
  host.view.mockRejectedValue(new Error("the host is gone"));
  const { result } = renderHook(() => useViewSession(), { wrapper });

  result.current({ sessionId: ONE, opened: false });

  await vi.waitFor(() => {
    expect(logged).toHaveBeenCalledTimes(2);
  });
  await settled();
  expect(sent()).toEqual([
    { sessionId: ONE, opened: false },
    { sessionId: ONE, opened: false },
  ]);
});

it("does not send again a session the page no longer views when its send fails late", async () => {
  const late = Promise.withResolvers<unknown>();
  host.view.mockReturnValueOnce(late.promise).mockResolvedValue(null);
  const { result } = renderHook(() => useViewSession(), { wrapper });

  result.current({ sessionId: ONE, opened: false });
  result.current({ sessionId: TWO, opened: false });
  await vi.waitFor(() => {
    expect(sent()).toHaveLength(2);
  });
  late.reject(new Error("the host is busy"));

  await vi.waitFor(() => {
    expect(logged).toHaveBeenCalledOnce();
  });
  await settled();
  expect(sent()).toEqual([
    { sessionId: ONE, opened: false },
    { sessionId: TWO, opened: false },
  ]);
});

it("does not send again once the page that viewed the session is gone", async () => {
  const late = Promise.withResolvers<unknown>();
  host.view.mockReturnValueOnce(late.promise).mockResolvedValue(null);
  const { result, unmount } = renderHook(() => useViewSession(), { wrapper });

  result.current({ sessionId: ONE, opened: false });
  unmount();
  late.reject(new Error("the host is busy"));

  await vi.waitFor(() => {
    expect(logged).toHaveBeenCalledOnce();
  });
  await settled();
  expect(sent()).toEqual([{ sessionId: ONE, opened: false }]);
});

it("asks the host to mark a session unread, and writes nothing in the cache", async () => {
  host.markUnread.mockResolvedValue(null);
  const { result } = renderHook(() => useMarkSessionUnread(), { wrapper });

  result.current.mutate({ sessionId: ONE });

  await vi.waitFor(() => {
    expect(result.current.isSuccess).toBe(true);
  });
  expect(host.markUnread).toHaveBeenCalledWith({ sessionId: ONE });
  expect(queryClient.getQueryCache().getAll()).toEqual([]);
});
