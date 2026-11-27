import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { ArchivedEmpty } from "~/features/archived/components/archived-empty";

it("says nothing is archived yet, and how to archive a task", () => {
  render(<ArchivedEmpty query="" />);

  expect(screen.getByText("Nothing archived")).toBeInTheDocument();
  expect(
    screen.getByText(
      "Archive a task from its “…” menu or a right-click. Its documents and its branch are kept.",
    ),
  ).toBeInTheDocument();
});

it("says what the search found nothing for, and what it covers", () => {
  render(<ArchivedEmpty query="zzgl" />);

  expect(
    screen.getByText("Nothing archived matches “zzgl”"),
  ).toBeInTheDocument();
  expect(
    screen.getByText(
      "The search covers the names of archived tasks and sessions.",
    ),
  ).toBeInTheDocument();
});
