import type { CommentThread } from "@repo/sdk";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { ResolvedCard } from "~/features/comments/components/column/resolved-card";

const NOW = new Date("2026-11-22T10:00:00.000Z");

function resolvedOf(comments: CommentThread["comments"]): CommentThread {
  return {
    id: "0190a4c0-0000-7000-8000-000000000081",
    taskId: "0190a4c0-0000-7000-8000-000000000001",
    path: "plan.md",
    anchor: { unit: "block", exact: "the window", prefix: null, suffix: null },
    createdAt: "2026-11-20T10:00:00.000Z",
    resolvedAt: "2026-11-21T10:00:00.000Z",
    comments,
  };
}

const THREAD = resolvedOf([
  {
    id: "0190a4c0-0000-7000-8000-0000000000c1",
    author: { id: "0190a4c0-0000-7000-8000-0000000000a1", name: "Ada" },
    body: "Too short?",
    createdAt: "2026-11-20T10:00:00.000Z",
    editedAt: null,
    deleted: false,
  },
  {
    id: "0190a4c0-0000-7000-8000-0000000000c2",
    author: { id: "0190a4c0-0000-7000-8000-0000000000a2", name: "Grace" },
    body: "Fixed.",
    createdAt: "2026-11-21T10:00:00.000Z",
    editedAt: null,
    deleted: false,
  },
]);

it("shows the badge, the quote, the first author, its age and the first comment only", () => {
  render(<ResolvedCard thread={THREAD} now={NOW} onReopen={vi.fn()} />);

  const card = screen.getByRole("article", {
    name: 'Resolved thread on "the window"',
  });
  expect(within(card).getByText("Resolved")).toBeInTheDocument();
  expect(within(card).getByText("the window")).toBeInTheDocument();
  expect(within(card).getByText("Ada")).toBeInTheDocument();
  expect(within(card).getByText("2d")).toBeInTheDocument();
  expect(within(card).getByText("Too short?")).toBeInTheDocument();
  expect(within(card).queryByText("Fixed.")).not.toBeInTheDocument();
});

it("names someone when the first comment is missing", () => {
  render(<ResolvedCard thread={resolvedOf([])} now={NOW} onReopen={vi.fn()} />);

  expect(screen.getByText("Someone")).toBeInTheDocument();
});

it("reopens the thread", () => {
  const onReopen = vi.fn<() => void>();
  render(<ResolvedCard thread={THREAD} now={NOW} onReopen={onReopen} />);

  fireEvent.click(
    screen.getByRole("button", { name: 'Reopen the thread on "the window"' }),
  );

  expect(onReopen).toHaveBeenCalledOnce();
});
