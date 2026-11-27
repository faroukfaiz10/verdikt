import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { LinkBox } from "~/features/settings/components/link-box";

const URL = "https://verdikt.northwind.dev/invite/k7Qm2x9RtVbA4nLp";

it("shows the link in mono, and that it works once", () => {
  render(<LinkBox url={URL} error={null} />);

  expect(screen.getByLabelText("Link")).toHaveTextContent(URL);
  expect(screen.getByLabelText("Link")).toHaveClass("font-mono");
  expect(screen.getByText("Works once")).toBeInTheDocument();
});

it("waits for the link the server issues", () => {
  render(<LinkBox url={null} error={null} />);

  expect(screen.getByLabelText("Link")).toHaveAttribute("aria-busy", "true");
});

it("says why the server issued no link", () => {
  render(<LinkBox url={null} error="Can't reach verdikt.northwind.dev." />);

  expect(screen.getByRole("alert")).toHaveTextContent(
    "Can't reach verdikt.northwind.dev.",
  );
  expect(screen.queryByLabelText("Link")).not.toBeInTheDocument();
});
