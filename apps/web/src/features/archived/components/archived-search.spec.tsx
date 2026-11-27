import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, onTestFinished, vi } from "vitest";

import { ArchivedSearch } from "~/features/archived/components/archived-search";

describe("ArchivedSearch", () => {
  it("hands every change of the field over", () => {
    const onChange = vi.fn();
    render(<ArchivedSearch query="ra" onChange={onChange} />);

    fireEvent.change(screen.getByRole("textbox", { name: "Search archived" }), {
      target: { value: "rat" },
    });

    expect(onChange).toHaveBeenCalledWith("rat");
  });

  it("clears a query with Escape or the button, and keeps Escape for others when empty", () => {
    const onChange = vi.fn();
    const outside = vi.fn();
    document.addEventListener("keydown", outside);
    onTestFinished(() => {
      document.removeEventListener("keydown", outside);
    });
    const { rerender } = render(
      <ArchivedSearch query="rate" onChange={onChange} />,
    );
    const field = screen.getByRole("textbox", { name: "Search archived" });

    fireEvent.keyDown(field, { key: "Escape" });
    expect(onChange).toHaveBeenLastCalledWith("");
    expect(outside).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Clear the search" }));
    expect(onChange).toHaveBeenCalledTimes(2);

    rerender(<ArchivedSearch query="" onChange={onChange} />);
    fireEvent.keyDown(field, { key: "Escape" });
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(outside).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByRole("button", { name: "Clear the search" }),
    ).not.toBeInTheDocument();
  });
});
