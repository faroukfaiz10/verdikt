import { afterEach, expect, it, vi } from "vitest";

import { openOutside } from "~/lib/open-outside";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("opens the address in a new window that cannot reach back to the app", () => {
  const open = vi.fn();
  vi.stubGlobal("open", open);

  openOutside("https://example.com/");

  expect(open).toHaveBeenCalledExactlyOnceWith(
    "https://example.com/",
    "_blank",
    "noopener",
  );
});
