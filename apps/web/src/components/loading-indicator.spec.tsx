import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { LoadingIndicator } from "~/components/loading-indicator";

it("is a status named by its loading label, spelled out for screen readers only", () => {
  render(<LoadingIndicator />);

  expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
  expect(screen.getByText("Loading")).toHaveClass("sr-only", { exact: true });
});

it("shows itself only once a load outlasts a short wait, so a quick one flashes no spinner", () => {
  render(<LoadingIndicator />);

  expect(screen.getByRole("status", { name: "Loading" })).toHaveClass(
    "appear-late",
  );
});
