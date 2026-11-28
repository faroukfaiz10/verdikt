import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, it, vi } from "vitest";

import { settleWithoutAct } from "~/__tests__/settle-without-act";
import { loadedCode, loadedComponent, useLoadedCode } from "~/lib/loaded-code";

function Shown({ code }: { code: ReturnType<typeof loadedCode<string>> }) {
  return <p>{useLoadedCode(code) ?? "nothing yet"}</p>;
}

it("loads the code once however many places show it", async () => {
  const load = vi.fn(() => Promise.resolve("the reader"));
  const code = loadedCode(load, "reader");

  render(
    <>
      <Shown code={code} />
      <Shown code={code} />
    </>,
  );
  await settleWithoutAct();

  expect(screen.getAllByText("the reader")).toHaveLength(2);
  expect(load).toHaveBeenCalledOnce();
});

it("says a load that failed and tries again the next time it is shown", async () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});
  const load = vi
    .fn<() => Promise<string>>()
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce("the reader");
  const code = loadedCode(load, "reader");

  const { unmount } = render(<Shown code={code} />);
  await settleWithoutAct();
  expect(screen.getByText("nothing yet")).toBeVisible();
  expect(logged).toHaveBeenCalledWith(
    "Verdikt could not load its reader.",
    expect.any(Error),
  );
  unmount();

  render(<Shown code={code} />);
  await settleWithoutAct();

  expect(screen.getByText("the reader")).toBeVisible();
  expect(load).toHaveBeenCalledTimes(2);
});

it("shows what it is given until the component is in, then the component with its props", async () => {
  const greeting =
    Promise.withResolvers<(props: { name: string }) => ReactNode>();
  const Greeting = loadedComponent(
    loadedCode(() => greeting.promise, "greeting"),
    <p>Loading</p>,
  );

  render(<Greeting name="Léa" />);
  expect(screen.getByText("Loading")).toBeVisible();
  greeting.resolve(({ name }) => <p>Hello {name}</p>);
  await settleWithoutAct();

  expect(screen.getByText("Hello Léa")).toBeVisible();
});
