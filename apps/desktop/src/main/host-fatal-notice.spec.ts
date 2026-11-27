import { HOST_FATAL_REASON } from "@repo/host/host-protocol";
import { describe, expect, it } from "vitest";

import { hostFatalNotice } from "./host-fatal-notice.js";

describe("host fatal notice", () => {
  it("asks the user to update when the data comes from a newer version", () => {
    expect(
      hostFatalNotice(HOST_FATAL_REASON.databaseFromNewerVersion),
    ).toMatchObject({
      title: expect.stringContaining("Update Verdikt"),
      detail: expect.stringContaining("newer version"),
    });
  });

  it("asks the user to free space when the disk has no room to migrate, and says nothing changed", () => {
    expect(hostFatalNotice(HOST_FATAL_REASON.diskFull)).toEqual({
      title: "Your disk is too full to open your data",
      detail: expect.stringMatching(/Free some space.*Nothing was changed\.$/),
    });
  });

  it("stays silent on a boot failure a restart may fix", () => {
    expect(hostFatalNotice(HOST_FATAL_REASON.bootFailed)).toBeNull();
  });
});
