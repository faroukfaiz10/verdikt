import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { Progress } from "~/components/ui/progress";

it("is a native progress bar out of 100 that says its value", () => {
  render(<Progress value={38} aria-label="Uploading" />);

  const bar = screen.getByRole("progressbar", { name: "Uploading" });
  expect(bar.tagName).toBe("PROGRESS");
  expect(bar).toHaveAttribute("max", "100");
  expect(bar).toHaveValue(38);
  expect(bar).toHaveAttribute("data-slot", "progress");
});

it("keeps its own size next to the classes it is given", () => {
  render(<Progress value={0} aria-label="Uploading" className="mt-3" />);

  expect(screen.getByRole("progressbar")).toHaveClass(
    "h-1.5",
    "w-full",
    "mt-3",
  );
});
