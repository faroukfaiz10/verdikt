import type { CommentThread } from "@repo/sdk";
import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";

import { OutdatedSection } from "~/features/comments/components/thread/outdated-section";

function threadOf(id: string): CommentThread {
  return {
    id,
    taskId: "0190a4c0-0000-7000-8000-000000000001",
    path: "plan.md",
    anchor: { unit: "block", exact: id, prefix: null, suffix: null },
    createdAt: "2026-11-20T10:00:00.000Z",
    resolvedAt: null,
    comments: [],
  };
}

it("is absent without an outdated thread", () => {
  render(<OutdatedSection threads={[]}>{() => null}</OutdatedSection>);

  expect(
    screen.queryByRole("region", { name: "Outdated comments" }),
  ).not.toBeInTheDocument();
});

it("counts the outdated threads and keeps their order", () => {
  render(
    <OutdatedSection threads={[threadOf("second"), threadOf("first")]}>
      {(thread) => <p key={thread.id}>{thread.id}</p>}
    </OutdatedSection>,
  );

  const section = screen.getByRole("region", { name: "Outdated comments" });
  expect(within(section).getByText("Outdated")).toBeInTheDocument();
  expect(within(section).getByText("2")).toBeInTheDocument();
  expect(
    within(section)
      .getAllByRole("paragraph")
      .map((line) => line.textContent),
  ).toEqual(["second", "first"]);
});
