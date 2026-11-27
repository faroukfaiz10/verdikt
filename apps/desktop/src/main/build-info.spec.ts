import { describe, expect, it } from "vitest";

import { parseBuildInfo, readBuildInfo } from "./build-info.js";

describe("the build stamp the app logs when it starts", () => {
  it("gives the commit, whether the repo was modified, and the build", () => {
    expect(
      parseBuildInfo(
        '{"version":"1.0.0","commit":"abc","dirty":true,"buildId":"f00"}',
      ),
    ).toEqual({ commit: "abc", dirty: true, buildId: "f00" });
  });

  it.each(["", "not json", "{}", '{"commit":1,"dirty":false}'])(
    "stays unknown rather than failing on %j",
    (text) => {
      expect(parseBuildInfo(text)).toEqual({
        commit: null,
        dirty: null,
        buildId: null,
      });
    },
  );

  it("stays unknown when no build wrote the file", () => {
    expect(readBuildInfo("/nowhere/build-info.json")).toEqual({
      commit: null,
      dirty: null,
      buildId: null,
    });
  });
});
