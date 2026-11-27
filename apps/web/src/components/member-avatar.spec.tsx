import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { MemberAvatar } from "~/components/member-avatar";

it("shows the member's initial, in capitals, in a round avatar hidden from screen readers", () => {
  render(<MemberAvatar name=" thomas Petit" />);

  const avatar = screen.getByText("T");
  expect(avatar).toHaveAttribute("aria-hidden", "true");
  expect(avatar).toHaveClass("size-7", "rounded-full", "text-avatar");
});
