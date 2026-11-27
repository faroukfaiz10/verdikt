import { describe, expect, it } from "vitest";

import { chunkKeyOf } from "./chunk-key";

describe("chunkKeyOf", () => {
  it("keeps every chunk of a copy in its own folder, under the organization, apart from document blobs", () => {
    expect(
      chunkKeyOf({
        organizationId: "0195f0c4-5b7a-7000-8000-000000000001",
        copyId: "0195f0c4-5b7a-7000-8000-0000000000aa",
        seq: 3,
        hash: "c".repeat(64),
      }),
    ).toBe(
      `conversations/0195f0c4-5b7a-7000-8000-000000000001/0195f0c4-5b7a-7000-8000-0000000000aa/3_${"c".repeat(64)}`,
    );
  });
});
