import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { LinkTiles } from "~/features/server/components/link-tiles";

it("joins Verdikt's tile to the organisation's", () => {
  render(<LinkTiles organisation="Northwind" />);

  expect(screen.getByText("N")).toBeInTheDocument();
  expect(screen.getByText("+")).toBeInTheDocument();
});

it("shows Verdikt's tile alone when there is no organisation to join", () => {
  render(<LinkTiles organisation={null} />);

  expect(screen.queryByText("+")).not.toBeInTheDocument();
});
