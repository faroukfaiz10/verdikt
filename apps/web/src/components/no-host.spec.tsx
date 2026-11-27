import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { NoHost } from "~/components/no-host";

it("tells the user to open the desktop app", () => {
  render(<NoHost />);

  expect(screen.getByText("No host connected")).toBeInTheDocument();
  expect(screen.getByText(/Open the app/)).toBeInTheDocument();
});
