import { expect, it } from "vitest";

import { chosenRepoOf } from "~/lib/chosen-repo";

const PLATFORM = {
  id: "0190a4c0-0000-7000-8000-0000000000aa",
  name: "platform",
};
const WIDGET = { id: "0190a4c0-0000-7000-8000-0000000000bb", name: "widget" };

it("chooses the repo used last", () => {
  expect(chosenRepoOf([PLATFORM, WIDGET], WIDGET.id)).toBe(WIDGET);
});

it("chooses the first repo when none was used last, or the last one is gone", () => {
  expect(chosenRepoOf([PLATFORM, WIDGET], null)).toBe(PLATFORM);
  expect(
    chosenRepoOf([PLATFORM, WIDGET], "0190a4c0-0000-7000-8000-0000000000ff"),
  ).toBe(PLATFORM);
});

it("chooses no repo when there is none", () => {
  expect(chosenRepoOf([], WIDGET.id)).toBeNull();
});
