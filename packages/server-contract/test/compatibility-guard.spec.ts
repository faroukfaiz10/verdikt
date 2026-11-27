import { readFile } from "node:fs/promises";

import { GenericContainer, type StartedTestContainer } from "testcontainers";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  BASELINE_PATH,
  REVERSE_LEVELS_PATH,
  SNAPSHOT_PATH,
} from "../scripts/openapi-document.js";

const OASDIFF_IMAGE =
  "tufin/oasdiff:v1.38.0@sha256:d8e4cfbd36234af05c0d48f679005bace2a0253a93e5064158b720bf24ec4bd6";

const SPECS = "/specs";

interface Comparison {
  exitCode: number;
  output: string;
}

describe("the server contract against its frozen baseline", () => {
  let oasdiff: StartedTestContainer;

  beforeAll(async () => {
    oasdiff = await new GenericContainer(OASDIFF_IMAGE)
      .withEntrypoint(["sleep"])
      .withCommand(["3600"])
      .withCopyFilesToContainer([
        { source: BASELINE_PATH, target: `${SPECS}/baseline.json` },
        { source: SNAPSHOT_PATH, target: `${SPECS}/snapshot.json` },
        { source: REVERSE_LEVELS_PATH, target: `${SPECS}/reverse-levels.txt` },
      ])
      .start();
  });

  afterAll(async () => {
    await oasdiff?.stop();
  });

  async function breaking(
    base: string,
    revision: string,
    extra: string[] = [],
  ): Promise<Comparison> {
    const { exitCode, output } = await oasdiff.exec([
      "oasdiff",
      "breaking",
      `${SPECS}/${base}`,
      `${SPECS}/${revision}`,
      "--fail-on",
      "ERR",
      "--color",
      "never",
      ...extra,
    ]);
    return { exitCode, output };
  }

  it("removes and narrows nothing an app already out there calls", async () => {
    const comparison = await breaking("baseline.json", "snapshot.json");

    expect(comparison).toMatchObject({ exitCode: 0 });
  });

  it("asks an older server for nothing it cannot answer", async () => {
    const comparison = await breaking("snapshot.json", "baseline.json", [
      "--severity-levels",
      `${SPECS}/reverse-levels.txt`,
    ]);

    expect(comparison).toMatchObject({ exitCode: 0 });
  });

  it("fails on a response field taken away", async () => {
    const document = JSON.parse(await readFile(BASELINE_PATH, "utf8")) as {
      paths: {
        "/compatibility": {
          get: {
            responses: {
              "200": {
                content: {
                  "application/json": {
                    schema: { properties: object; required: string[] };
                  };
                };
              };
            };
          };
        };
      };
    };
    const { schema } =
      document.paths["/compatibility"].get.responses["200"].content[
        "application/json"
      ];
    Reflect.deleteProperty(schema.properties, "features");
    schema.required = schema.required.filter((field) => field !== "features");
    await oasdiff.copyContentToContainer([
      { content: JSON.stringify(document), target: `${SPECS}/narrowed.json` },
    ]);

    const { exitCode, output } = await breaking(
      "baseline.json",
      "narrowed.json",
    );

    expect(exitCode).toBe(1);
    expect(output).toContain("response-required-property-removed");
  });
});
