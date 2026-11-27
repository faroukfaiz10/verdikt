import type { Terminal } from "@xterm/xterm";
import { afterEach, expect, it } from "vitest";

import { StableCellFit } from "~/features/terminal/lib/stable-cell-fit";

const CHARACTER = { width: 7.8, height: 15.6 };

afterEach(() => {
  document.body.replaceChildren();
});

function terminalIn(
  box: { width: number; height: number },
  grid: { cols: number; rows: number },
): Terminal {
  const parent = document.createElement("div");
  parent.style.width = `${box.width}px`;
  parent.style.height = `${box.height}px`;
  const element = document.createElement("div");
  parent.append(element);
  document.body.append(parent);
  const terminal = {
    element,
    cols: grid.cols,
    rows: grid.rows,
    options: {
      fontFamily: "monospace",
      fontSize: 13,
      lineHeight: 1,
      letterSpacing: 0,
      scrollback: 5000,
      overviewRuler: {},
    },
  };
  return terminal as unknown as Terminal;
}

function fitFor(terminal: Terminal): StableCellFit {
  const fit = new StableCellFit(() => CHARACTER);
  fit.activate(terminal);
  return fit;
}

it("proposes the same grid for the same box, whatever the current grid", () => {
  const box = { width: 814, height: 600 };

  const fromSmall = fitFor(terminalIn(box, { cols: 52, rows: 10 }));
  const fromLarge = fitFor(terminalIn(box, { cols: 75, rows: 50 }));

  expect(fromSmall.proposeDimensions()).toEqual({ cols: 114, rows: 37 });
  expect(fromLarge.proposeDimensions()).toEqual({ cols: 114, rows: 37 });
});

it("sizes the cell like the DOM renderer once WebGL is gone", () => {
  const fit = fitFor(
    terminalIn({ width: 814, height: 600 }, { cols: 80, rows: 24 }),
  );

  fit.useRenderer("dom");

  expect(fit.proposeDimensions()).toEqual({ cols: 102, rows: 37 });
});

it("keeps at least two columns and one row", () => {
  const fit = fitFor(
    terminalIn({ width: 10, height: 4 }, { cols: 80, rows: 24 }),
  );

  expect(fit.proposeDimensions()).toEqual({ cols: 2, rows: 1 });
});

it("proposes nothing before it is activated or while no font is measured", () => {
  const unmeasured = new StableCellFit(() => undefined);
  unmeasured.activate(
    terminalIn({ width: 814, height: 600 }, { cols: 80, rows: 24 }),
  );

  expect(
    new StableCellFit(() => CHARACTER).proposeDimensions(),
  ).toBeUndefined();
  expect(unmeasured.proposeDimensions()).toBeUndefined();
});
