import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { TooltipProvider } from "~/components/ui/tooltip";
import { TaskMenu } from "~/features/task-view/components/task-menu";

function openMenu(canArchive: boolean) {
  const handlers = {
    onRename: vi.fn<() => void>(),
    onCopyBranch: vi.fn<(branch: string) => void>(),
    onArchive: vi.fn<() => void>(),
  };
  render(
    <TooltipProvider>
      <TaskMenu branch="fix-login" canArchive={canArchive} {...handlers} />
    </TooltipProvider>,
  );
  fireEvent.pointerDown(screen.getByRole("button", { name: "More actions" }), {
    button: 0,
    ctrlKey: false,
  });
  return { ...handlers, menu: screen.getByRole("menu") };
}

it("ends with Archive, after a separator, as the mockup does", () => {
  const { menu } = openMenu(true);

  expect(
    within(menu)
      .getAllByRole("menuitem")
      .map((item) => item.textContent),
  ).toEqual(["Rename", "Copy branch name", "Archive"]);
  expect(within(menu).getByRole("separator")).toBeInTheDocument();
});

it("hands Archive to its caller", () => {
  const { menu, onArchive } = openMenu(true);

  fireEvent.click(within(menu).getByRole("menuitem", { name: "Archive" }));

  expect(onArchive).toHaveBeenCalledOnce();
});

it("offers no Archive, and no separator, while the task cannot be archived", () => {
  const { menu } = openMenu(false);

  expect(
    within(menu).queryByRole("menuitem", { name: "Archive" }),
  ).not.toBeInTheDocument();
  expect(within(menu).queryByRole("separator")).not.toBeInTheDocument();
});
