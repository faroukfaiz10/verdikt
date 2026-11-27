import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { NewerReleaseNotice } from "~/features/sidebar/components/newer-release-notice";

const RELEASE = {
  version: "0.3.0",
  url: "https://github.com/verdikt-sh/verdikt/releases/tag/v0.3.0",
};

afterEach(() => {
  vi.restoreAllMocks();
});

it("names the newer version", () => {
  render(<NewerReleaseNotice release={RELEASE} />);

  expect(screen.getByText("Verdikt 0.3.0 is out")).toBeInTheDocument();
});

it("opens the release's page in the browser", () => {
  const open = vi.spyOn(window, "open").mockReturnValue(null);
  render(<NewerReleaseNotice release={RELEASE} />);

  fireEvent.click(screen.getByRole("button", { name: "View release" }));

  expect(open).toHaveBeenCalledWith(RELEASE.url, "_blank", "noopener");
});
