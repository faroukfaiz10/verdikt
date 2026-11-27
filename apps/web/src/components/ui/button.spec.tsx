import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { Button } from "~/components/ui/button";

it("sizes a navigation row by its text role and keeps the colour of its variant", () => {
  render(
    <Button variant="sidebar-nav-muted" size="nav-row">
      Back to app
    </Button>,
  );

  const row = screen.getByRole("button", { name: "Back to app" });
  expect(row).toHaveClass("text-item", "text-muted-foreground");
  expect(row).not.toHaveClass("text-sm");
});

it("keeps the default size of every other button", () => {
  render(<Button>Connect</Button>);

  expect(screen.getByRole("button", { name: "Connect" })).toHaveClass(
    "text-sm",
  );
});

it("covers its frame with a button the pointer alone uses", () => {
  render(
    <Button variant="cover" size="cover" aria-hidden="true" tabIndex={-1} />,
  );

  const cover = screen.getByRole("button", { hidden: true });
  expect(cover).toHaveAttribute("data-variant", "cover");
  expect(cover).toHaveClass("absolute", "inset-0", "cursor-zoom-in", "p-0");
  expect(cover).toHaveAttribute("tabindex", "-1");
});
