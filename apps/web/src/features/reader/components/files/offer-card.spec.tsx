import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { TooltipProvider } from "~/components/ui/tooltip";
import { OfferCard } from "~/features/reader/components/files/offer-card";

type Calls = {
  add: () => void;
  dismiss: () => void;
  opened: () => void;
  warm: () => void;
};

async function show(path: string, given: Calls) {
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => (
        <TooltipProvider>
          <OfferCard
            path={path}
            age="2m"
            onAdd={given.add}
            onDismiss={given.dismiss}
            onOpened={given.opened}
            onWarm={given.warm}
          />
        </TooltipProvider>
      ),
    }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(<RouterProvider router={router} />);
  return { router, card: await screen.findByRole("listitem", { name: path }) };
}

function noCalls(): Calls {
  return { add: vi.fn(), dismiss: vi.fn(), opened: vi.fn(), warm: vi.fn() };
}

it("shows the name, the folder and the age of the file, and opens it in a tab from its name", async () => {
  const given = noCalls();
  const { router, card } = await show("docs/api/rate-limits.md", given);

  const open = within(card).getByRole("link");
  expect(open).toHaveTextContent("rate-limits.mddocs/api2m");
  expect(open).toHaveAttribute("title", "Open docs/api/rate-limits.md");
  expect(within(card).getByText("Not an artifact yet")).toBeInTheDocument();

  fireEvent.pointerEnter(open);
  fireEvent.click(open);

  expect(given.warm).toHaveBeenCalled();
  expect(given.opened).toHaveBeenCalledOnce();
  await vi.waitFor(() => {
    expect(router.state.location.search).toMatchObject({
      tabs: ["docs/api/rate-limits.md"],
    });
  });
});

it("shows no folder for a file at the root of the worktree", async () => {
  const { card } = await show("NOTES.md", noCalls());

  expect(within(card).getByRole("link")).toHaveTextContent(/^NOTES\.md2m$/);
});

it("adds the file, or dismisses the offer", async () => {
  const given = noCalls();
  const { card } = await show("docs/rate-limits.md", given);

  fireEvent.click(
    within(card).getByRole("button", { name: "Add to artifacts" }),
  );
  fireEvent.click(within(card).getByRole("button", { name: "Dismiss" }));

  expect(given.add).toHaveBeenCalledOnce();
  expect(given.dismiss).toHaveBeenCalledOnce();
});
