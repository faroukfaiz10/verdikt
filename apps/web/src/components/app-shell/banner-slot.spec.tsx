import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";

import {
  BannerPortal,
  BannerSlot,
  BannerSlotProvider,
} from "~/components/app-shell/banner-slot";

function Screen({ name }: { name: string }) {
  return (
    <section aria-label={name}>
      <BannerSlot />
    </section>
  );
}

it("renders the banner in the slot the screen placed", async () => {
  render(
    <BannerSlotProvider>
      <BannerPortal>
        <p>A banner</p>
      </BannerPortal>
      <Screen name="Shell" />
    </BannerSlotProvider>,
  );

  const shell = screen.getByRole("region", { name: "Shell" });
  expect(await within(shell).findByText("A banner")).toBeInTheDocument();
});

it("renders the banner in place when no screen placed a slot", () => {
  render(
    <BannerSlotProvider>
      <BannerPortal>
        <p>A banner</p>
      </BannerPortal>
    </BannerSlotProvider>,
  );

  expect(screen.getByText("A banner")).toBeInTheDocument();
});

it("renders the banner in place outside any provider", () => {
  render(
    <BannerPortal>
      <p>A banner</p>
    </BannerPortal>,
  );

  expect(screen.getByText("A banner")).toBeInTheDocument();
});

it("follows the slot when the screen changes", async () => {
  const view = render(
    <BannerSlotProvider>
      <BannerPortal>
        <p>A banner</p>
      </BannerPortal>
      <Screen key="shell" name="Shell" />
    </BannerSlotProvider>,
  );
  expect(
    await within(screen.getByRole("region", { name: "Shell" })).findByText(
      "A banner",
    ),
  ).toBeInTheDocument();

  view.rerender(
    <BannerSlotProvider>
      <BannerPortal>
        <p>A banner</p>
      </BannerPortal>
      <Screen key="settings" name="Settings" />
    </BannerSlotProvider>,
  );

  expect(
    await within(screen.getByRole("region", { name: "Settings" })).findByText(
      "A banner",
    ),
  ).toBeInTheDocument();
  expect(screen.getAllByText("A banner")).toHaveLength(1);
});

it("lets a screen place its slot outside any provider, where it stays empty", () => {
  render(<Screen name="Shell" />);

  expect(screen.getByRole("region", { name: "Shell" })).toHaveTextContent(/^$/);
});
