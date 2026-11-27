import { act, renderHook } from "@testing-library/react";
import { expect, it } from "vitest";

import {
  useColumnHeightActions,
  useColumnHeights,
} from "~/features/comments/hooks/use-column-heights";

it("records a batch of card heights for one document only", () => {
  const { result: plan } = renderHook(() => useColumnHeights("t\nplan.md"));
  const { result: notes } = renderHook(() => useColumnHeights("t\nnotes.md"));
  const { result: actions } = renderHook(() => useColumnHeightActions());

  act(() => {
    actions.current.measure("t\nplan.md", [
      { id: "a", state: "collapsed", height: 72 },
      { id: "b", state: "collapsed", height: 96 },
    ]);
  });

  expect(Object.fromEntries(plan.current)).toEqual({
    "a:collapsed": 72,
    "b:collapsed": 96,
  });
  expect(notes.current.size).toBe(0);
});

it("keeps one height per state of a card, and the heights of threads no longer shown", () => {
  const { result: plan } = renderHook(() => useColumnHeights("t\nstates.md"));
  const { result: actions } = renderHook(() => useColumnHeightActions());

  act(() => {
    actions.current.measure("t\nstates.md", [
      { id: "a", state: "collapsed", height: 72 },
      { id: "b", state: "collapsed", height: 96 },
    ]);
  });
  act(() => {
    actions.current.measure("t\nstates.md", [
      { id: "a", state: "open", height: 240 },
    ]);
  });

  expect(Object.fromEntries(plan.current)).toEqual({
    "a:collapsed": 72,
    "a:open": 240,
    "b:collapsed": 96,
  });
});

it("keeps the heights it holds when a batch changes none of them", () => {
  const { result: plan } = renderHook(() => useColumnHeights("t\nsame.md"));
  const { result: actions } = renderHook(() => useColumnHeightActions());
  act(() => {
    actions.current.measure("t\nsame.md", [
      { id: "a", state: "open", height: 240 },
    ]);
  });
  const first = plan.current;

  act(() => {
    actions.current.measure("t\nsame.md", [
      { id: "a", state: "open", height: 240 },
    ]);
  });

  expect(plan.current).toBe(first);
});

it("forgets the heights of one document and keeps the others", () => {
  const { result: plan } = renderHook(() => useColumnHeights("t\ngone.md"));
  const { result: notes } = renderHook(() => useColumnHeights("t\nkept.md"));
  const { result: actions } = renderHook(() => useColumnHeightActions());
  act(() => {
    actions.current.measure("t\ngone.md", [
      { id: "a", state: "open", height: 240 },
    ]);
    actions.current.measure("t\nkept.md", [
      { id: "b", state: "open", height: 120 },
    ]);
  });

  act(() => {
    actions.current.forget("t\ngone.md");
    actions.current.forget("t\nnever.md");
  });

  expect(plan.current.size).toBe(0);
  expect(Object.fromEntries(notes.current)).toEqual({ "b:open": 120 });
});
