import { Entity } from "@repo/core/libs/ddd/entity.base";
import type {
  Mapper,
  MapperVO,
  PersistenceMapper,
} from "@repo/core/libs/ddd/mapper.interface";
import { ValueObject } from "@repo/core/libs/ddd/value-object.base";
import { describe, expect, expectTypeOf, it } from "vitest";

interface ParcelProps {
  weightGrams: number;
}

interface ParcelRow {
  id: string;
  weight_grams: number;
}

class Parcel extends Entity<ParcelProps> {
  public get weightGrams(): number {
    return this.props.weightGrams;
  }
}

class Postcode extends ValueObject<{ code: string }> {
  public get code(): string {
    return this.props.code;
  }

  protected validate(): void {}
}

const STORED_AT = new Date("2026-03-01T08:00:00Z");

class ParcelMapper implements Mapper<Parcel, ParcelRow, { grams: number }> {
  public toPersistence(parcel: Parcel): ParcelRow {
    return { id: parcel.id, weight_grams: parcel.weightGrams };
  }

  public toDomain(row: ParcelRow): Parcel {
    return new Parcel({
      id: row.id,
      props: { weightGrams: row.weight_grams },
      createdAt: STORED_AT,
      updatedAt: STORED_AT,
    });
  }

  public toResponse(parcel: Parcel): { grams: number } {
    return { grams: parcel.weightGrams };
  }
}

class PostcodeMapper implements MapperVO<Postcode, string> {
  public toResponse(postcode: Postcode): string {
    return postcode.code;
  }
}

describe("mapper interfaces", () => {
  it("lets a mapper round-trip an entity and shape a response", () => {
    const mapper = new ParcelMapper();
    const parcel = mapper.toDomain({ id: "p-1", weight_grams: 420 });

    expectTypeOf(mapper).toExtend<PersistenceMapper<Parcel, ParcelRow>>();
    expect(mapper.toPersistence(parcel)).toEqual({
      id: "p-1",
      weight_grams: 420,
    });
    expect(mapper.toResponse(parcel)).toEqual({ grams: 420 });
  });

  it("lets a value-object mapper shape a response", () => {
    expect(
      new PostcodeMapper().toResponse(new Postcode({ code: "75011" })),
    ).toBe("75011");
  });
});
