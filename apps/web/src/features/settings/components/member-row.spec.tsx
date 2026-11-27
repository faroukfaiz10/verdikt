import type { Member } from "@repo/sdk";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { MemberRow } from "~/features/settings/components/member-row";

const THOMAS: Member = {
  id: "thomas",
  name: "Thomas Petit",
  email: "thomas@northwind.dev",
  role: "member",
  deviceCount: 2,
  you: false,
};

function renderRow(member = THOMAS) {
  const onReset = vi.fn();
  const onRemove = vi.fn();
  render(
    <ul>
      <MemberRow
        member={member}
        organisation="Northwind"
        onReset={onReset}
        onRemove={onRemove}
      />
    </ul>,
  );
  return { onReset, onRemove };
}

function openMenu(): void {
  fireEvent.keyDown(
    screen.getByRole("button", { name: "Actions for Thomas Petit" }),
    { key: "Enter" },
  );
}

it("shows the member's avatar, name, email and role", () => {
  renderRow();

  expect(screen.getByText("T")).toBeInTheDocument();
  expect(screen.getByText("Thomas Petit")).toBeInTheDocument();
  expect(screen.getByText("thomas@northwind.dev")).toBeInTheDocument();
  expect(screen.getByText("Member")).toBeInTheDocument();
});

it.each([
  { who: "you", member: { ...THOMAS, you: true, role: "admin" as const } },
  { who: "the owner", member: { ...THOMAS, role: "owner" as const } },
])("has no menu for $who", ({ member }) => {
  renderRow(member);

  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

it("says which row is you", () => {
  renderRow({ ...THOMAS, you: true });

  expect(screen.getByText("You")).toBeInTheDocument();
});

it("offers to reset the password, then to remove the member in red", async () => {
  const { onReset } = renderRow();
  openMenu();

  const remove = await screen.findByRole("menuitem", {
    name: "Remove from Northwind",
  });
  expect(remove).toHaveAttribute("data-variant", "destructive");
  expect(screen.getByRole("separator")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("menuitem", { name: "Reset password…" }));
  expect(onReset).toHaveBeenCalledExactlyOnceWith(THOMAS);
});

it("asks to remove the member", async () => {
  const { onRemove } = renderRow();
  openMenu();

  fireEvent.click(
    await screen.findByRole("menuitem", { name: "Remove from Northwind" }),
  );

  expect(onRemove).toHaveBeenCalledExactlyOnceWith(THOMAS);
});
