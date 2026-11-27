import { render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { TokenLines } from "~/features/reader/components/token-line";

afterEach(() => {
  vi.restoreAllMocks();
});

it("splits the code once, however often the lines render again", () => {
  const code = "const a = 1;\nconst b = 2;\nconst c = 3;";
  const split = vi.spyOn(String.prototype, "split");
  const splitsOfCode = () =>
    split.mock.contexts.filter((context) => String(context) === code).length;
  const tokens = new Uint32Array(0);
  const { container, rerender } = render(
    <TokenLines code={code} tokens={tokens} />,
  );
  const first = splitsOfCode();
  rerender(<TokenLines code={code} tokens={tokens} />);
  rerender(<TokenLines code={code} tokens={tokens} />);

  expect(first).toBeGreaterThan(0);
  expect(splitsOfCode()).toBe(first);
  expect(container).toHaveTextContent("const a = 1; const b = 2; const c = 3;");
});
