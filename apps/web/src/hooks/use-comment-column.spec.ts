import { act, renderHook } from "@testing-library/react";
import { expect, it } from "vitest";

import {
  useColumnGeometry,
  useColumnGeometryActions,
} from "~/hooks/use-comment-column";
import type { ColumnGeometry } from "~/lib/comment-anchor";

const EVERY_ROW = { start: 0, end: Infinity };

function geometry(
  tops: Record<string, number>,
  band: ColumnGeometry["band"] = EVERY_ROW,
): ColumnGeometry {
  return { tops: new Map(Object.entries(tops)), draft: null, band };
}

it("places a document's geometry and forgets it", () => {
  const { result: plan } = renderHook(() => useColumnGeometry("t\nplan.md"));
  const { result: actions } = renderHook(() => useColumnGeometryActions());

  expect(plan.current).toBeNull();

  act(() => {
    actions.current.place("t\nplan.md", geometry({ a: 120 }));
  });

  expect(plan.current?.tops.get("a")).toBe(120);

  act(() => {
    actions.current.forget("t\nplan.md");
  });

  expect(plan.current).toBeNull();
});

it("keeps the geometry it holds when the same one is placed again", () => {
  const { result: plan } = renderHook(() => useColumnGeometry("t\nsame.md"));
  const { result: actions } = renderHook(() => useColumnGeometryActions());
  act(() => {
    actions.current.place("t\nsame.md", geometry({ a: 120, b: 300 }));
  });
  const first = plan.current;

  act(() => {
    actions.current.place("t\nsame.md", geometry({ a: 120, b: 300 }));
  });

  expect(plan.current).toBe(first);

  act(() => {
    actions.current.place("t\nsame.md", geometry({ a: 120, b: 310 }));
  });

  expect(plan.current).not.toBe(first);
  expect(plan.current?.tops.get("b")).toBe(310);

  act(() => {
    actions.current.place("t\nsame.md", {
      tops: new Map([
        ["a", 120],
        ["b", 310],
      ]),
      draft: 40,
      band: EVERY_ROW,
    });
  });

  expect(plan.current?.draft).toBe(40);
});

it("keeps the geometry it holds at an equal band, and takes a new band", () => {
  const { result: plan } = renderHook(() => useColumnGeometry("t\nband.md"));
  const { result: actions } = renderHook(() => useColumnGeometryActions());
  act(() => {
    actions.current.place(
      "t\nband.md",
      geometry({ a: 120 }, { start: -400, end: 1200 }),
    );
  });
  const first = plan.current;

  act(() => {
    actions.current.place(
      "t\nband.md",
      geometry({ a: 120 }, { start: -400, end: 1200 }),
    );
  });

  expect(plan.current).toBe(first);

  act(() => {
    actions.current.place(
      "t\nband.md",
      geometry({ a: 120 }, { start: 400, end: Infinity }),
    );
  });

  expect(plan.current?.band).toEqual({ start: 400, end: Infinity });
});

it("keeps each document's geometry apart", () => {
  const { result: plan } = renderHook(() => useColumnGeometry("t\none.md"));
  const { result: notes } = renderHook(() => useColumnGeometry("t\ntwo.md"));
  const { result: actions } = renderHook(() => useColumnGeometryActions());

  act(() => {
    actions.current.place("t\none.md", geometry({ a: 1 }));
    actions.current.forget("t\ntwo.md");
  });

  expect(plan.current?.tops.get("a")).toBe(1);
  expect(notes.current).toBeNull();
});

it("keeps the tops it holds when only the band moves", () => {
  const { result: plan } = renderHook(() => useColumnGeometry("t\nband.md"));
  const { result: actions } = renderHook(() => useColumnGeometryActions());
  act(() => {
    actions.current.place("t\nband.md", geometry({ a: 120 }));
  });
  const tops = plan.current?.tops;

  act(() => {
    actions.current.place(
      "t\nband.md",
      geometry({ a: 120 }, { start: 400, end: 800 }),
    );
  });

  expect(plan.current?.band).toEqual({ start: 400, end: 800 });
  expect(plan.current?.tops).toBe(tops);
});
