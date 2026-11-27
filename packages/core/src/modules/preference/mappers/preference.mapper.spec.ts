import {
  ArgumentInvalidException,
  VersionedJsonException,
} from "@repo/core/libs/exceptions/exception";
import { PreferenceAggregate } from "@repo/core/modules/preference/domain/preference/preference.aggregate";
import { PreferenceMapper } from "@repo/core/modules/preference/mappers/preference.mapper";
import { describe, expect, it } from "vitest";

const CREATED = new Date("2026-11-14T10:00:00.000Z");
const UPDATED = new Date("2026-11-14T11:00:00.000Z");
const mapper = new PreferenceMapper();

describe("PreferenceMapper", () => {
  it("writes a preference as its name, its versioned value and its dates", () => {
    expect(
      mapper.toPersistence(
        PreferenceAggregate.choose({
          name: "theme",
          value: "dark",
          at: CREATED,
        }),
      ),
    ).toEqual({
      name: "theme",
      value: '{"v":1,"value":"dark"}',
      created_at: CREATED,
      updated_at: CREATED,
    });
  });

  it("reads a row back into the preference it holds", () => {
    const preference = mapper.toDomain({
      name: "theme",
      value: '{"v":1,"value":"light"}',
      created_at: CREATED,
      updated_at: UPDATED,
    });

    expect(preference.value()).toBe("light");
    expect(preference.createdAt).toEqual(CREATED);
    expect(preference.updatedAt).toEqual(UPDATED);
  });

  it("refuses a row whose value its preference cannot read", () => {
    expect(() =>
      mapper.toDomain({
        name: "theme",
        value: '{"v":1,"value":"sepia"}',
        created_at: CREATED,
        updated_at: UPDATED,
      }),
    ).toThrow(VersionedJsonException);
  });

  it("refuses a row whose name no preference has", () => {
    expect(() =>
      mapper.toDomain({
        name: "fontSize",
        value: '{"v":1,"value":14}',
        created_at: CREATED,
        updated_at: UPDATED,
      }),
    ).toThrow(ArgumentInvalidException);
  });
});
