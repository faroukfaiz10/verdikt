import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import {
  BannerPortal,
  BannerSlotProvider,
} from "~/components/app-shell/banner-slot";
import { BlockingScreen } from "~/components/app-shell/blocking-screen";

it("puts its content in the one main landmark of the window, named for the screen", () => {
  render(
    <BlockingScreen label="Join an organization">
      <p>Join Northwind</p>
    </BlockingScreen>,
  );

  expect(screen.getAllByRole("main")).toHaveLength(1);
  expect(
    screen.getByRole("main", { name: "Join an organization" }),
  ).toHaveTextContent("Join Northwind");
});

it("keeps a slot for the banner of the screen, above its content", () => {
  render(
    <BannerSlotProvider>
      <BlockingScreen label="Join an organization">
        <p>Join Northwind</p>
      </BlockingScreen>
      <BannerPortal>
        <div role="status">Reconnecting…</div>
      </BannerPortal>
    </BannerSlotProvider>,
  );

  const banner = screen.getByRole("status");
  expect(banner).toHaveTextContent("Reconnecting…");
  expect(screen.getByRole("main")).not.toContainElement(banner);
  expect(
    banner.compareDocumentPosition(screen.getByRole("main")) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});
