import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { settleWithoutAct } from "~/__tests__/settle-without-act";
import { DocumentCommentsContainer } from "~/features/comments/document-comments.container";

vi.mock("~/features/comments/components/thread/document-comments", () => ({
  DocumentComments: () => <p>Léa's comments</p>,
}));

it("shows the comments as soon as their code is in, without the wait React puts on revealing suspended content", async () => {
  render(<DocumentCommentsContainer />);
  await import("~/features/comments/components/thread/document-comments");

  await settleWithoutAct();

  expect(screen.getByText("Léa's comments")).toBeVisible();
});
