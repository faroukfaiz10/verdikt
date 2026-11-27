import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import type * as PasteRequestHooks from "~/hooks/use-paste-request";

let hooks: typeof PasteRequestHooks;

const FIRST = {
  taskId: "0190a4c0-0000-7000-8000-000000000001",
  owner: "me" as const,
  path: "docs/plan.md",
  threads: [],
  outdated: new Set<string>(),
  all: false,
};

const SECOND = { ...FIRST, path: "docs/spec.md", all: true };

beforeEach(async () => {
  vi.resetModules();
  hooks = await import("~/hooks/use-paste-request");
});

function mount() {
  return renderHook(() => ({
    request: hooks.usePasteRequest(),
    actions: hooks.usePasteRequestActions(),
  }));
}

it("asks for nothing at first", () => {
  const { result } = mount();

  expect(result.current.request).toBeNull();
});

it("holds the request it was opened with", () => {
  const { result } = mount();

  act(() => {
    result.current.actions.open(FIRST);
  });

  expect(result.current.request).toBe(FIRST);
});

it("forgets the request when it closes", () => {
  const { result } = mount();
  act(() => {
    result.current.actions.open(FIRST);
  });

  act(() => {
    result.current.actions.close();
  });

  expect(result.current.request).toBeNull();
});

it("keeps the last request when it is opened twice", () => {
  const { result } = mount();

  act(() => {
    result.current.actions.open(FIRST);
    result.current.actions.open(SECOND);
  });

  expect(result.current.request).toBe(SECOND);
});
