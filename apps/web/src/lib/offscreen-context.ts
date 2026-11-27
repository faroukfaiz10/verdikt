export type OffscreenContext = () => OffscreenCanvasRenderingContext2D | null;

export function lazyOffscreenContext(
  settings?: CanvasRenderingContext2DSettings,
): OffscreenContext {
  let context: OffscreenCanvasRenderingContext2D | null | undefined;
  return () => {
    if (context === undefined) {
      context =
        typeof OffscreenCanvas === "function"
          ? new OffscreenCanvas(1, 1).getContext("2d", settings)
          : null;
    }
    return context;
  };
}
