import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { settleWithoutAct } from "~/__tests__/settle-without-act";
import { ReaderPanelContainer } from "~/features/reader/reader-panel.container";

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
  await import("~/features/reader/components/panel/member-panel");

  await settleWithoutAct();

  expect(screen.getByText("Léa's documents")).toBeVisible();
});
