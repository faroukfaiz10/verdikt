import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { ReaderPanelContainer } from "~/features/reader/reader-panel.container";

const REVEAL_SOONER_THAN_SUSPENSE_MS = 150;

vi.mock("~/hooks/use-on-member-task", () => ({
  useOnMemberTask: () => true,
}));

vi.mock("~/features/reader/components/panel/member-panel", () => ({
  MemberPanel: () => <p>Léa's documents</p>,
}));

vi.mock("~/features/reader/components/panel/panel", () => ({
  Panel: () => <p>My documents</p>,
}));

it("shows the panel as soon as its code is in, without the wait React puts on revealing suspended content", async () => {
  render(<ReaderPanelContainer />);

  expect(
    await screen.findByText(
      "Léa's documents",
      {},
      { timeout: REVEAL_SOONER_THAN_SUSPENSE_MS },
    ),
  ).toBeVisible();
});
