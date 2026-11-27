import { FitAddon } from "@xterm/addon-fit";
import type { ITerminalDimensions } from "@xterm/addon-fit";
import type { Terminal } from "@xterm/xterm";

import { lazyOffscreenContext } from "~/lib/offscreen-context";

type CharacterSize = { width: number; height: number };

export type MeasureCharacter = (font: string) => CharacterSize | undefined;

export type RendererKind = "webgl" | "dom";

const MINIMUM_COLS = 2;
const MINIMUM_ROWS = 1;
const DEFAULT_SCROLLBAR_WIDTH = 14;

const measuringContext = lazyOffscreenContext();

function measureCharacter(font: string): CharacterSize | undefined {
  const context = measuringContext();
  if (context === null) {
    return undefined;
  }
  context.font = font;
  const metrics = context.measureText("W");
  const height = metrics.fontBoundingBoxAscent + metrics.fontBoundingBoxDescent;
  return metrics.width > 0 && height > 0
    ? { width: metrics.width, height }
    : undefined;
}

function pixels(style: CSSStyleDeclaration, property: string): number {
  return Number.parseInt(style.getPropertyValue(property), 10) || 0;
}

export class StableCellFit extends FitAddon {
  private terminal: Terminal | undefined;
  private renderer: RendererKind = "webgl";

  public constructor(
    private readonly measure: MeasureCharacter = measureCharacter,
  ) {
    super();
  }

  public override activate(terminal: Terminal): void {
    super.activate(terminal);
    this.terminal = terminal;
  }

  public useRenderer(renderer: RendererKind): void {
    this.renderer = renderer;
  }

  public override proposeDimensions(): ITerminalDimensions | undefined {
    const terminal = this.terminal;
    const parent = terminal?.element?.parentElement;
    if (terminal?.element === undefined || !parent) {
      return undefined;
    }
    const { options } = terminal;
    const character = this.measure(
      `${options.fontSize}px ${options.fontFamily}`,
    );
    if (character === undefined) {
      return undefined;
    }
    const ratio = window.devicePixelRatio || 1;
    const deviceWidth =
      this.renderer === "webgl"
        ? Math.floor(character.width * ratio)
        : character.width * ratio;
    const cellWidth =
      (deviceWidth + Math.round(options.letterSpacing ?? 0)) / ratio;
    const cellHeight =
      Math.floor(
        Math.ceil(character.height * ratio) * (options.lineHeight ?? 1),
      ) / ratio;
    const scrollbar =
      options.scrollback === 0
        ? 0
        : (options.overviewRuler?.width ?? DEFAULT_SCROLLBAR_WIDTH);
    const parentStyle = getComputedStyle(parent);
    const elementStyle = getComputedStyle(terminal.element);
    const width =
      Math.max(0, pixels(parentStyle, "width")) -
      pixels(elementStyle, "padding-left") -
      pixels(elementStyle, "padding-right") -
      scrollbar;
    const height =
      pixels(parentStyle, "height") -
      pixels(elementStyle, "padding-top") -
      pixels(elementStyle, "padding-bottom");
    return {
      cols: Math.max(MINIMUM_COLS, Math.floor(width / cellWidth)),
      rows: Math.max(MINIMUM_ROWS, Math.floor(height / cellHeight)),
    };
  }
}
