import { lazyOffscreenContext } from "~/lib/offscreen-context";

export type Rgba = readonly [number, number, number, number];

export type ColourReader = (colour: string) => Rgba | undefined;

const OPAQUE = 255;
const HEX = 16;

const pixelContext = lazyOffscreenContext({ willReadFrequently: true });

function acceptsColour(
  context: OffscreenCanvasRenderingContext2D,
  colour: string,
): boolean {
  context.fillStyle = context.createLinearGradient(0, 0, 1, 1);
  context.fillStyle = colour;
  return typeof context.fillStyle === "string";
}

export function readColour(colour: string): Rgba | undefined {
  const context = pixelContext();
  if (context === null || !acceptsColour(context, colour)) {
    return undefined;
  }
  context.globalCompositeOperation = "copy";
  context.fillRect(0, 0, 1, 1);
  const [red = 0, green = 0, blue = 0, alpha = OPAQUE] = context.getImageData(
    0,
    0,
    1,
    1,
  ).data;
  return [red, green, blue, alpha];
}

function hexByte(channel: number): string {
  return channel.toString(HEX).padStart(2, "0");
}

export function toHex([red, green, blue, alpha]: Rgba): string {
  const channels =
    alpha < OPAQUE ? [red, green, blue, alpha] : [red, green, blue];
  return `#${channels.map(hexByte).join("")}`;
}
