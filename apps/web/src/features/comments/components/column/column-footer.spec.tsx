import type { CommentThread } from "@repo/sdk";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { ColumnFooter } from "~/features/comments/components/column/column-footer";

const NOW = new Date("2026-11-22T10:00:00.000Z");

function threadOf(id: string, quote: string): CommentThread {
  return {
    id,
    taskId: "0190a4c0-0000-7000-8000-000000000001",
    path: "plan.md",
    anchor: { unit: "block", exact: quote, prefix: null, suffix: null },
    createdAt: "2026-11-20T10:00:00.000Z",
    resolvedAt: null,
    comments: [],
  };
}

const GONE = threadOf("0190a4c0-0000-7000-8000-000000000091", "gone");
const DONE = {
  ...threadOf("0190a4c0-0000-7000-8000-000000000092", "done"),
  resolvedAt: "2026-11-21T10:00:00.000Z",
};

function footerOf({
  outdated = [],
  resolved = [],
  onReopen = vi.fn(),
}: {
  outdated?: readonly CommentThread[];
  resolved?: readonly CommentThread[];
  onReopen?: (thread: CommentThread) => void;
}) {
  return (
    <ColumnFooter
      outdated={outdated}
      resolved={resolved}
      now={NOW}
      onReopen={onReopen}
    >
      {(thread) => (
        <p key={thread.id}>{`Outdated card of ${thread.anchor.exact}`}</p>
      )}
    </ColumnFooter>
  );
}

it("draws nothing without an outdated or a resolved thread", () => {
  render(footerOf({}));

  expect(
    screen.queryByRole("region", { name: "Outdated comments" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: /Resolved/u }),
  ).not.toBeInTheDocument();
});

it("lists the outdated threads with their count, and no Resolved group without one", () => {
  render(footerOf({ outdated: [GONE] }));

  const section = screen.getByRole("region", { name: "Outdated comments" });
  expect(within(section).getByText("1")).toBeInTheDocument();
  expect(
    within(section).getByText("Outdated card of gone"),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: /Resolved/u }),
  ).not.toBeInTheDocument();
});

it("folds the resolved threads until asked, then reopens one", () => {
  const onReopen = vi.fn<(thread: CommentThread) => void>();
  render(footerOf({ resolved: [DONE], onReopen }));
  const toggle = screen.getByRole("button", { name: "Resolved 1" });

  expect(toggle).toHaveAttribute("aria-expanded", "false");
  expect(
    screen.queryByRole("article", { name: 'Resolved thread on "done"' }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("region", { name: "Outdated comments" }),
  ).not.toBeInTheDocument();

  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute("aria-expanded", "true");
  fireEvent.click(
    screen.getByRole("button", { name: 'Reopen the thread on "done"' }),
  );

  expect(onReopen).toHaveBeenCalledWith(DONE);

  fireEvent.click(toggle);
  expect(
    screen.queryByRole("article", { name: 'Resolved thread on "done"' }),
  ).not.toBeInTheDocument();
});
