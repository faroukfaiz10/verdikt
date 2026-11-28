import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { settleWithoutAct } from "~/__tests__/settle-without-act";
import { loadedCode, useLoadedCode } from "~/lib/loaded-code";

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
