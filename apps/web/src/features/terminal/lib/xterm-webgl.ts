import { WebglAddon } from "@xterm/addon-webgl";
import type { Terminal } from "@xterm/xterm";

type CanvasSize = { width: number; height: number };

const SHELVED_CANVAS_PX = 1;

export class DrawingBuffers {
  private readonly shelvedFrom = new Map<HTMLCanvasElement, CanvasSize>();

  public constructor(private readonly canvases: readonly HTMLCanvasElement[]) {}

  public shelve(): void {
    for (const canvas of this.canvases) {
      if (this.shelvedFrom.has(canvas)) {
        continue;
      }
      this.shelvedFrom.set(canvas, {
        width: canvas.width,
        height: canvas.height,
      });
      canvas.width = SHELVED_CANVAS_PX;
      canvas.height = SHELVED_CANVAS_PX;
    }
  }

  public unshelve(): boolean {
    let restored = false;
    for (const [canvas, size] of this.shelvedFrom) {
      if (
        canvas.width === SHELVED_CANVAS_PX &&
        canvas.height === SHELVED_CANVAS_PX
      ) {
        canvas.width = size.width;
        canvas.height = size.height;
        restored = true;
      }
    }
    this.shelvedFrom.clear();
    return restored;
  }
}

function canvasesOf(term: Terminal): Set<HTMLCanvasElement> {
  return new Set(term.element?.querySelectorAll("canvas") ?? []);
}

export function loadWebgl(
  term: Terminal,
  onLoss: () => void,
): { webgl: WebglAddon; buffers: DrawingBuffers } | null {
  const before = canvasesOf(term);
  try {
    const webgl = new WebglAddon();
    webgl.onContextLoss(onLoss);
    term.loadAddon(webgl);
    const added = [...canvasesOf(term)].filter((canvas) => !before.has(canvas));
    return { webgl, buffers: new DrawingBuffers(added) };
  } catch {
    return null;
  }
}
