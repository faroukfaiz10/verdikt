import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { Copy, Link2 } from "lucide-react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "~/components/ui/tooltip";
import { CopyButton } from "~/features/reader/components/header/copy-button";
import type { CopyChoice } from "~/hooks/use-document-copy";

const REASON = "Paused: update Verdikt to 0.4.0 or later. See the banner.";

const copyLink = vi.fn<() => Promise<void>>();
const copyPath = vi.fn<() => Promise<void>>();

const READY: CopyChoice = {
  kind: "link",
  label: "Copy link",
  icon: Link2,
  copy: copyLink,
  disabledReason: null,
};
const PAUSED: CopyChoice = {
  ...READY,
  copy: () => Promise.resolve(),
  disabledReason: { text: REASON },
};
const PATH: CopyChoice = {
  kind: "path",
  label: "Copy path",
  icon: Copy,
  copy: copyPath,
  disabledReason: null,
};

class NoResizeObserver {
  observe(): void {
    return;
  }
  unobserve(): void {
    return;
  }
  disconnect(): void {
    return;
  }
}

function renderButton(...choices: CopyChoice[]) {
  render(
    <TooltipProvider delayDuration={0}>
      <CopyButton choices={choices} />
    </TooltipProvider>,
  );
}

async function openMenu(): Promise<HTMLElement> {
  fireEvent.pointerDown(
    screen.getByRole("button", { name: "Copy link or path" }),
    { button: 0, ctrlKey: false },
  );
  return screen.findByRole("menu");
}

function choose(name: string | RegExp): void {
  fireEvent.click(screen.getByRole("menuitem", { name }));
}

beforeEach(() => {
  copyLink.mockReset().mockResolvedValue();
  copyPath.mockReset().mockResolvedValue();
  vi.stubGlobal("ResizeObserver", NoResizeObserver);
});

describe("CopyButton, with a link and a path", () => {
  it("opens a menu of two entries, each copying its own text", async () => {
    renderButton(READY, PATH);

    expect(
      screen.getByRole("button", { name: "Copy link or path" }),
    ).toHaveClass("hidden", "@min-[430px]:flex");
    await openMenu();
    choose("Copy link");
    await waitFor(() => {
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    });
    await openMenu();
    choose("Copy path");

    expect(copyLink).toHaveBeenCalledTimes(1);
    expect(copyPath).toHaveBeenCalledTimes(1);
  });

  it("is walked with the keyboard, and gives the focus back to the button on Escape", async () => {
    renderButton(READY, PATH);
    const button = screen.getByRole("button", { name: "Copy link or path" });

    act(() => {
      button.focus();
    });
    fireEvent.keyDown(button, { key: "Enter" });
    const link = await screen.findByRole("menuitem", { name: "Copy link" });
    await waitFor(() => {
      expect(link).toHaveFocus();
    });
    fireEvent.keyDown(link, { key: "ArrowDown" });
    const path = screen.getByRole("menuitem", { name: "Copy path" });
    await waitFor(() => {
      expect(path).toHaveFocus();
    });
    fireEvent.keyDown(path, { key: "Enter" });

    expect(copyPath).toHaveBeenCalledTimes(1);
    expect(copyLink).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    });
    expect(button).toHaveFocus();
    fireEvent.keyDown(button, { key: "Enter" });
    fireEvent.keyDown(await screen.findByRole("menu"), { key: "Escape" });
    await waitFor(() => {
      expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    });
    expect(button).toHaveFocus();
  });

  it("turns off the link entry with its reason while sharing is paused, and still copies the path", async () => {
    renderButton(PAUSED, PATH);

    await openMenu();
    const link = screen.getByRole("menuitem", { name: /Copy link/u });
    expect(link).toHaveAttribute("aria-disabled", "true");
    expect(link).toHaveTextContent(REASON);
    fireEvent.click(link);
    expect(copyLink).not.toHaveBeenCalled();
    choose("Copy path");

    expect(copyPath).toHaveBeenCalledTimes(1);
  });

  it("lets the keyboard reach the paused link entry, which copies nothing and keeps the menu open", async () => {
    renderButton(PAUSED, PATH);
    const button = screen.getByRole("button", { name: "Copy link or path" });

    act(() => {
      button.focus();
    });
    fireEvent.keyDown(button, { key: "Enter" });
    const link = await screen.findByRole("menuitem", { name: /Copy link/u });
    await waitFor(() => {
      expect(link).toHaveFocus();
    });
    expect(link).toHaveAttribute("aria-disabled", "true");
    fireEvent.keyDown(link, { key: "Enter" });

    expect(copyLink).not.toHaveBeenCalled();
    expect(screen.getByRole("menu")).toBeInTheDocument();
    fireEvent.keyDown(link, { key: "ArrowDown" });
    await waitFor(() => {
      expect(screen.getByRole("menuitem", { name: "Copy path" })).toHaveFocus();
    });
  });
});

describe("CopyButton, with one of them", () => {
  it("copies the link at once when there is no path", () => {
    renderButton(READY);

    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));

    expect(copyLink).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("is turned off with its reason when the paused link is all there is", async () => {
    renderButton(PAUSED);

    const button = screen.getByRole("button", { name: "Copy link" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(button);
    act(() => {
      button.focus();
    });

    expect(await screen.findByRole("tooltip")).toHaveTextContent(REASON);
    expect(copyLink).not.toHaveBeenCalled();
  });

  it("copies the path at once in solo, and names nothing Copy link", () => {
    renderButton(PATH);

    const button = screen.getByRole("button", { name: "Copy path" });
    expect(button).toHaveClass("hidden", "@min-[430px]:flex");
    fireEvent.click(button);

    expect(copyPath).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.queryByText("Copy link")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Copy link/u }),
    ).not.toBeInTheDocument();
  });

  it("is absent when there is neither", () => {
    renderButton();

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
