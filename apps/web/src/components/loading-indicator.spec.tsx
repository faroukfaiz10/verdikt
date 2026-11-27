import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { LoadingIndicator } from "~/components/loading-indicator";

it("is a status named by its loading label, spelled out for screen readers only", () => {
  render(<LoadingIndicator />);

  expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
  expect(screen.getByText("Loading")).toHaveClass("sr-only", { exact: true });
});
