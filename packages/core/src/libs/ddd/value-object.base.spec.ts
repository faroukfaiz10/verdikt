import { ValueObject } from "@repo/core/libs/ddd/value-object.base";
import { ArgumentNotProvidedException } from "@repo/core/libs/exceptions/exception";
import { describe, expect, it, vi } from "vitest";

interface TemperatureProps {
  celsius: number;
}

class Temperature extends ValueObject<TemperatureProps> {
  public static readonly seen = vi.fn<(props: TemperatureProps) => void>();

  public get celsius(): number {
    return this.props.celsius;
  }

  protected validate(props: TemperatureProps): void {
    Temperature.seen(props);
    if (props.celsius < -273.15) {
      throw new RangeError("below absolute zero");
    }
  }
}

class Labels extends ValueObject<{ tags: Record<string, string> }> {
  protected validate(): void {}
}

class Loose extends ValueObject<unknown> {
  protected validate(): void {}
}

describe("ValueObject", () => {
  it("exposes its props to subclass getters", () => {
    expect(new Temperature({ celsius: 21 }).celsius).toBe(21);
  });

  it.each([null, undefined, {}, [], "", [[], {}]])(
    "rejects empty props %o",
    (props) => {
      expect(() => new Loose(props)).toThrow(ArgumentNotProvidedException);
    },
  );

  it.each([0, false, new Date(0), "   ", [0]])(
    "accepts non-empty props %o",
    (props) => {
      expect(() => new Loose(props)).not.toThrow();
    },
  );

  it("accepts a key holding an empty object", () => {
    expect(() => new Labels({ tags: {} })).not.toThrow();
  });

  it("validates the given props once, letting its error through", () => {
    Temperature.seen.mockClear();
    const props = { celsius: -300 };
    let built: Temperature | undefined;

    expect(() => {
      built = new Temperature(props);
    }).toThrow(RangeError);
    expect(built).toBeUndefined();
    expect(Temperature.seen).toHaveBeenCalledTimes(1);
    expect(Temperature.seen).toHaveBeenCalledWith(props);
  });

  it("calls validate exactly once per construction", () => {
    Temperature.seen.mockClear();

    const cold = new Temperature({ celsius: 4 });
    const colder = new Temperature({ celsius: 5 });

    expect([cold.celsius, colder.celsius]).toEqual([4, 5]);
    expect(Temperature.seen).toHaveBeenCalledTimes(2);
  });
});
