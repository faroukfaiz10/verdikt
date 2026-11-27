import { describe, expect, it } from "vitest";
import { z } from "zod";

import { createUuidV7 } from "./uuid-v7.js";

describe("createUuidV7", () => {
  it("mints a version 7 id that starts with the time", () => {
    const id = createUuidV7(0x01_23_45_67_89_ab);

    expect(id).toMatch(
      /^01234567-89ab-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it("mints an id the contract takes as a UUIDv7, and a new one each time", () => {
    const first = createUuidV7();
    const second = createUuidV7();

    expect(z.uuidv7().safeParse(first).success).toBe(true);
    expect(second).not.toBe(first);
  });
});
