import { PreferenceAggregate } from "@repo/core/modules/preference/domain/preference/preference.aggregate";
import { describe, expect, it } from "vitest";

const AT = new Date("2026-11-14T10:00:00.000Z");

describe("PreferenceAggregate", () => {
  it("is known by the name of the preference it holds", () => {
    const preference = PreferenceAggregate.choose({
      name: "theme",
      value: "dark",
      at: AT,
    });

    expect(preference.id).toBe("theme");
    expect(preference.name).toBe("theme");
    expect(preference.isNamed("theme")).toBe(true);
    expect(preference.value()).toBe("dark");
    expect(preference.createdAt).toEqual(AT);
    expect(preference.updatedAt).toEqual(AT);
  });

  it("says whether it holds the default of its preference", () => {
    expect(
      PreferenceAggregate.choose({
        name: "theme",
        value: "system",
        at: AT,
      }).isDefault(),
    ).toBe(true);
    expect(
      PreferenceAggregate.choose({
        name: "theme",
        value: "light",
        at: AT,
      }).isDefault(),
    ).toBe(false);
  });

  it("encodes its value in the versioned envelope of its preference", () => {
    expect(
      PreferenceAggregate.choose({
        name: "theme",
        value: "light",
        at: AT,
      }).encoded(),
    ).toBe('{"v":1,"value":"light"}');
  });
});
