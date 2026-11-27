import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { SettingsRow } from "~/features/settings/components/settings-row";

it("shows the title, the description and what sits on its right", () => {
  render(
    <SettingsRow title="Updates" description="Download new versions.">
      <button type="button">Check again</button>
    </SettingsRow>,
  );

  expect(screen.getByText("Updates")).toBeInTheDocument();
  expect(screen.getByText("Download new versions.")).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Check again" }),
  ).toBeInTheDocument();
});

it("shows only the title when there is neither description nor right side", () => {
  render(<SettingsRow title="Organization" />);

  expect(screen.getByText("Organization")).toBeInTheDocument();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
