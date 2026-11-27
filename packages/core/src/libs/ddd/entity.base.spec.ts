import { Entity } from "@repo/core/libs/ddd/entity.base";
import { ValueObject } from "@repo/core/libs/ddd/value-object.base";
import {
  ArgumentInvalidException,
  ArgumentNotProvidedException,
  ArgumentOutOfRangeException,
} from "@repo/core/libs/exceptions/exception";
import { describe, expect, it } from "vitest";

interface BookProps {
  title: string;
  shelf: { row: number };
}

const CREATED = new Date("2026-03-01T08:00:00Z");

class Book extends Entity<BookProps> {
  public rename(title: string, at: Date): void {
    if (title === this.props.title) {
      return;
    }
    this.props.title = title;
    this.touch(at);
  }

  public moveRow(row: number, at: Date): void {
    this.props.shelf = { row };
    this.touch(at);
  }

  public get row(): number {
    return this.props.shelf.row;
  }

  public get title(): string {
    return this.props.title;
  }
}

class Anything extends Entity<Record<string, unknown>> {}

class Colour extends ValueObject<{ hex: string }> {
  protected validate(): void {}
}

function book(id: string, title = "Dune"): Book {
  return new Book({
    id,
    props: { title, shelf: { row: 1 } },
    createdAt: CREATED,
    updatedAt: CREATED,
  });
}

function propsWith(count: number): Record<string, number> {
  return Object.fromEntries(
    Array.from({ length: count }, (_, index) => [`k${index}`, index]),
  );
}

describe("Entity", () => {
  it("keeps the dates it is given", () => {
    const createdAt = new Date("2020-01-01T00:00:00Z");
    const updatedAt = new Date("2021-06-15T00:00:00Z");
    const entity = new Book({
      id: "b-2",
      props: { title: "Emma", shelf: { row: 2 } },
      createdAt,
      updatedAt,
    });

    expect(entity.id).toBe("b-2");
    expect(entity.createdAt).toBe(createdAt);
    expect(entity.updatedAt).toBe(updatedAt);
  });

  it("moves updatedAt to the instant a business method is given", () => {
    const entity = book("b-3");
    const changedAt = new Date("2026-03-01T08:00:05Z");

    entity.rename("Children of Dune", changedAt);

    expect(entity.title).toBe("Children of Dune");
    expect(entity.updatedAt).toBe(changedAt);
    expect(entity.createdAt).toBe(CREATED);
  });

  it("leaves updatedAt alone when a business method changes nothing", () => {
    const entity = book("b-4");

    entity.rename("Dune", new Date("2026-03-01T08:00:05Z"));

    expect(entity.updatedAt).toBe(CREATED);
  });

  it("moves updatedAt on a nested change made by a business method", () => {
    const entity = book("b-9");
    const changedAt = new Date("2026-03-01T08:00:05Z");

    entity.moveRow(9, changedAt);

    expect(entity.row).toBe(9);
    expect(entity.updatedAt).toBe(changedAt);
  });

  it("refuses empty props", () => {
    expect(
      () =>
        new Anything({
          id: "x",
          props: {},
          createdAt: CREATED,
          updatedAt: CREATED,
        }),
    ).toThrow(ArgumentNotProvidedException);
  });

  it("refuses props that are not an object", () => {
    expect(
      () =>
        new Anything({
          id: "x",
          props: 7 as unknown as Record<string, unknown>,
          createdAt: CREATED,
          updatedAt: CREATED,
        }),
    ).toThrow(ArgumentInvalidException);
    expect(
      () =>
        new Anything({
          id: "x",
          props: "abc" as unknown as Record<string, unknown>,
          createdAt: CREATED,
          updatedAt: CREATED,
        }),
    ).toThrow(ArgumentInvalidException);
  });

  it("accepts 50 props and refuses 51", () => {
    expect(
      () =>
        new Anything({
          id: "x",
          props: propsWith(50),
          createdAt: CREATED,
          updatedAt: CREATED,
        }),
    ).not.toThrow();
    expect(
      () =>
        new Anything({
          id: "x",
          props: propsWith(51),
          createdAt: CREATED,
          updatedAt: CREATED,
        }),
    ).toThrow(ArgumentOutOfRangeException);
  });

  it("is equal to another instance with the same id", () => {
    expect(book("b-5", "Dune").equals(book("b-5", "Emma"))).toBe(true);
    expect(book("b-5").equals(book("b-6"))).toBe(false);
  });

  it("is never equal to nothing or to a value object", () => {
    const entity = book("b-7");

    expect(entity.equals(null)).toBe(false);
    expect(entity.equals(undefined)).toBe(false);
    expect(entity.equals()).toBe(false);
    expect(entity.equals(new Colour({ hex: "#fff" }))).toBe(false);
  });

  it("equals itself, even with an empty id", () => {
    const entity = book("b-8");
    const anonymous = book("");

    expect(entity.equals(entity)).toBe(true);
    expect(anonymous.equals(anonymous)).toBe(true);
    expect(anonymous.equals(book(""))).toBe(false);
  });
});
