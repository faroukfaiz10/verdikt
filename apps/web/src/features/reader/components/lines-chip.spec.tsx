import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { LinesChip } from "~/features/reader/components/lines-chip";

it("names a range of lines, and clears it", () => {
  const onClear = vi.fn();
  render(<LinesChip lines={{ from: 12, to: 30 }} onClear={onClear} />);
  expect(screen.getByText("Lines 12–30")).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "Clear the highlighted lines" }),
  );
  expect(onClear).toHaveBeenCalledOnce();
});

it("names a single line", () => {
  render(<LinesChip lines={{ from: 12, to: 12 }} onClear={vi.fn()} />);
  expect(screen.getByText("Line 12")).toBeInTheDocument();
});
