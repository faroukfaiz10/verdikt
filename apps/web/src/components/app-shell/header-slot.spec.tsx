import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";

import {
  HeaderPortal,
  HeaderSlot,
  HeaderSlotProvider,
} from "~/components/app-shell/header-slot";

function Header({ name }: { name: string }) {
  return (
    <header aria-label={name}>
      <section aria-label="Title">
        <HeaderSlot name="title" />
      </section>
      <section aria-label="Actions">
        <HeaderSlot name="actions" />
      </section>
    </header>
  );
}

it("renders what a screen gives each slot in the slot the header placed", async () => {
  render(
    <HeaderSlotProvider>
      <Header name="Main" />
      <HeaderPortal slot="title">
        <p>Fix the login</p>
      </HeaderPortal>
      <HeaderPortal slot="actions">
        <p>More actions</p>
      </HeaderPortal>
    </HeaderSlotProvider>,
  );

  const title = screen.getByRole("region", { name: "Title" });
  const actions = screen.getByRole("region", { name: "Actions" });
  expect(await within(title).findByText("Fix the login")).toBeInTheDocument();
  expect(within(actions).getByText("More actions")).toBeInTheDocument();
  expect(within(title).queryByText("More actions")).not.toBeInTheDocument();
});

it("renders nothing while no header placed the slot", () => {
  render(
    <HeaderSlotProvider>
      <HeaderPortal slot="title">
        <p>Fix the login</p>
      </HeaderPortal>
    </HeaderSlotProvider>,
  );

  expect(screen.queryByText("Fix the login")).not.toBeInTheDocument();
});

it("renders nothing outside any provider", () => {
  render(
    <HeaderPortal slot="title">
      <p>Fix the login</p>
    </HeaderPortal>,
  );

  expect(screen.queryByText("Fix the login")).not.toBeInTheDocument();
});

it("follows the slot when the header changes", async () => {
  const content = (
    <HeaderPortal slot="title">
      <p>Fix the login</p>
    </HeaderPortal>
  );
  const view = render(
    <HeaderSlotProvider>
      <Header key="main" name="Main" />
      {content}
    </HeaderSlotProvider>,
  );
  expect(
    await within(screen.getByRole("banner", { name: "Main" })).findByText(
      "Fix the login",
    ),
  ).toBeInTheDocument();

  view.rerender(
    <HeaderSlotProvider>
      <Header key="other" name="Other" />
      {content}
    </HeaderSlotProvider>,
  );

  expect(
    await within(screen.getByRole("banner", { name: "Other" })).findByText(
      "Fix the login",
    ),
  ).toBeInTheDocument();
  expect(screen.getAllByText("Fix the login")).toHaveLength(1);
});

it("lets a header place its slots outside any provider, where they stay empty", () => {
  render(<Header name="Main" />);

  expect(screen.getByRole("banner", { name: "Main" })).toHaveTextContent(/^$/);
});
