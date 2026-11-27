import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";

import { loadQuery } from "~/lib/load-query";

const QUERY_KEY = ["mode"];

function answers() {
  const pending: ((value: string) => void)[] = [];
  let answered: string | null = null;
  let calls = 0;
  return {
    queryFn: ({ signal }: { signal: AbortSignal }) => {
      calls += 1;
      return new Promise<string>((resolve, reject) => {
        if (answered !== null) {
          resolve(answered);
          return;
        }
        pending.push(resolve);
        signal.addEventListener("abort", () => {
          reject(new Error("aborted"));
        });
      });
    },
    answer: (value: string) => {
      answered = value;
      for (const resolve of pending.splice(0)) {
        resolve(value);
      }
    },
    calls: () => calls,
  };
}

describe("loadQuery", () => {
  it("answers when the fetch it joined is cancelled because the screen that watched it closed", async () => {
    const queryClient = new QueryClient();
    const host = answers();
    queryClient.setQueryData(QUERY_KEY, "solo");
    const observer = new QueryObserver(queryClient, {
      queryKey: QUERY_KEY,
      queryFn: host.queryFn,
    });
    const unsubscribe = observer.subscribe(() => undefined);
    await Promise.resolve();
    expect(host.calls()).toBe(1);

    const loaded = loadQuery(queryClient, {
      queryKey: QUERY_KEY,
      queryFn: host.queryFn,
    });
    unsubscribe();
    await Promise.resolve();
    host.answer("organisation");

    await expect(loaded).resolves.toBe("organisation");
    expect(host.calls()).toBe(2);
  });

  it("rejects with the fetch's own error", async () => {
    const queryClient = new QueryClient();

    await expect(
      loadQuery(queryClient, {
        queryKey: QUERY_KEY,
        queryFn: () => Promise.reject(new Error("host lost")),
      }),
    ).rejects.toThrow("host lost");
  });
});
