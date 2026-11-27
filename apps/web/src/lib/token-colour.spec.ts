import { afterEach, expect, it, vi } from "vitest";

const PAINTS: Record<string, readonly number[]> = {
  "oklch(0.975 0 0)": [247, 247, 247, 255],
  "oklch(1 0 0 / 9%)": [255, 255, 255, 23],
};

class FakeContext {
  public globalCompositeOperation = "source-over";
  private paint: string | object = "#000000";

  public get fillStyle(): string | object {
    return this.paint;
  }

  public set fillStyle(value: string | object) {
    if (typeof value !== "string" || value in PAINTS) this.paint = value;
  }

  public createLinearGradient(): object {
    return {};
  }

  public fillRect(): void {}

  public getImageData(): { data: readonly number[] } {
    return {
      data: typeof this.paint === "string" ? (PAINTS[this.paint] ?? []) : [],
    };
  }
}

class FakeOffscreenCanvas {
  public getContext(): FakeContext {
    return new FakeContext();
  }
}

async function freshColours() {
  vi.resetModules();
  return import("~/lib/token-colour");
}

afterEach(() => {
  vi.unstubAllGlobals();
});

it("reads a colour the canvas understands, alpha included", async () => {
  vi.stubGlobal("OffscreenCanvas", FakeOffscreenCanvas);
  const { readColour } = await freshColours();

  expect(readColour("oklch(0.975 0 0)")).toEqual([247, 247, 247, 255]);
  expect(readColour("oklch(1 0 0 / 9%)")).toEqual([255, 255, 255, 23]);
});

it("reads nothing from a colour the canvas refuses", async () => {
  vi.stubGlobal("OffscreenCanvas", FakeOffscreenCanvas);
  const { readColour } = await freshColours();

  expect(readColour("var(--card)")).toBeUndefined();
});

it("reads nothing where the page has no canvas", async () => {
  vi.stubGlobal("OffscreenCanvas", undefined);
  const { readColour } = await freshColours();

  expect(readColour("oklch(0.975 0 0)")).toBeUndefined();
});

it("writes an opaque colour in six digits and a translucent one in eight", async () => {
  const { toHex } = await freshColours();

  expect(toHex([247, 247, 247, 255])).toBe("#f7f7f7");
  expect(toHex([10, 109, 142, 255])).toBe("#0a6d8e");
  expect(toHex([255, 255, 255, 23])).toBe("#ffffff17");
});
