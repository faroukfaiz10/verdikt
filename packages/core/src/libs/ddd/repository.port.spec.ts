import { Paginated } from "@repo/core/libs/ddd/repository.port";
import { describe, expect, it } from "vitest";

describe("Paginated", () => {
  it("exposes the page values it was built from", () => {
    const data = ["kiwi", "plum"];
    const page = new Paginated({ count: 12, limit: 2, page: 3, data });

    expect(page.count).toBe(12);
    expect(page.limit).toBe(2);
    expect(page.page).toBe(3);
    expect(page.data).toBe(data);
  });
});
