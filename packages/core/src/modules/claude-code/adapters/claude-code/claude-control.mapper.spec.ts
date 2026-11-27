import {
  answerOf,
  isUnsupported,
  listingOf,
} from "@repo/core/modules/claude-code/adapters/claude-code/claude-control.mapper";
import { describe, expect, it } from "vitest";

const OPUS = {
  value: "opus",
  displayName: "Opus",
  description: "Opus 5.5 · Most capable",
  supportedEffortLevels: ["low", "medium", "high", "xhigh", "max"],
  supportsFastMode: true,
};

const SONNET = {
  value: "sonnet",
  displayName: "Sonnet",
  description: "Sonnet 5.5",
  supportedEffortLevels: ["low", "medium", "high"],
};

function line(response: unknown): string {
  return JSON.stringify({ type: "control_response", response });
}

describe("answerOf", () => {
  it("reads a success with its request id and its response", () => {
    expect(
      answerOf(
        line({
          subtype: "success",
          request_id: "verdikt-list-models",
          response: { models: [] },
        }),
      ),
    ).toEqual({
      requestId: "verdikt-list-models",
      ok: true,
      response: { models: [] },
    });
  });

  it("reads an error with its text", () => {
    expect(
      answerOf(
        line({
          subtype: "error",
          request_id: "verdikt-list-models",
          error: "Unsupported control request subtype: list_models",
        }),
      ),
    ).toEqual({
      requestId: "verdikt-list-models",
      ok: false,
      error: "Unsupported control request subtype: list_models",
    });
  });

  it.each([
    ["a line that is not JSON", "not json {"],
    ["an empty line", ""],
    [
      "a system line",
      JSON.stringify({ type: "system", subtype: "init", session_id: "x" }),
    ],
    [
      "a control response without a request id",
      line({ subtype: "success", response: {} }),
    ],
    [
      "a control response of an unknown subtype",
      line({ subtype: "pending", request_id: "verdikt-list-models" }),
    ],
  ])("passes over %s", (_title, text) => {
    expect(answerOf(text)).toBeNull();
  });
});

describe("isUnsupported", () => {
  it("tells the refusal of an older claude from any other error", () => {
    expect(
      isUnsupported("Unsupported control request subtype: list_models"),
    ).toBe(true);
    expect(isUnsupported("Unsupported control request subtype")).toBe(true);
    expect(isUnsupported("get_settings is not available")).toBe(false);
  });
});

describe("listingOf", () => {
  it("reads the model each row resolves to", () => {
    const listing = listingOf({
      listModels: {
        models: [
          { ...OPUS, resolvedModel: "claude-opus-5-5" },
          { ...SONNET, resolvedModel: "" },
        ],
      },
      settings: null,
    });

    expect(listing?.models.map((model) => model.resolvedModel)).toEqual([
      "claude-opus-5-5",
      null,
    ]);
  });

  it("reads each model with its effort levels and fast mode, and the default from the applied settings", () => {
    expect(
      listingOf({
        listModels: { models: [OPUS, SONNET] },
        settings: { applied: { model: "sonnet", effort: "high" } },
      }),
    ).toEqual({
      models: [
        {
          value: "opus",
          displayName: "Opus",
          description: "Opus 5.5 · Most capable",
          effortLevels: ["low", "medium", "high", "xhigh", "max"],
          supportsFastMode: true,
          disabled: false,
          resolvedModel: null,
        },
        {
          value: "sonnet",
          displayName: "Sonnet",
          description: "Sonnet 5.5",
          effortLevels: ["low", "medium", "high"],
          supportsFastMode: false,
          disabled: false,
          resolvedModel: null,
        },
      ],
      defaultModel: "sonnet",
      own: null,
    });
  });

  it.each([
    {
      name: "the theme and the hooks the user's own settings name",
      sources: [
        {
          source: "userSettings",
          settings: { theme: "custom:mine", disableAllHooks: true },
        },
        { source: "flagSettings", settings: { disableAllHooks: false } },
      ],
      own: { theme: "custom:mine", hooksOff: true },
    },
    {
      name: "nothing of what Verdikt passed on the command line",
      sources: [
        {
          source: "flagSettings",
          settings: { theme: "auto", disableAllHooks: true },
        },
      ],
      own: { theme: null, hooksOff: false },
    },
    {
      name: "the last settings that name them",
      sources: [
        { source: "userSettings", settings: { theme: "dark" } },
        {
          source: "policySettings",
          settings: { theme: "light", disableAllHooks: true },
        },
        { source: "localSettings", settings: { disableAllHooks: false } },
      ],
      own: { theme: "light", hooksOff: false },
    },
    {
      name: "no theme and hooks left on when no settings name them",
      sources: [{ source: "userSettings", settings: { theme: 4 } }],
      own: { theme: null, hooksOff: false },
    },
  ])("reads $name", ({ sources, own }) => {
    expect(
      listingOf({
        listModels: { models: [OPUS] },
        settings: { applied: {}, sources },
      })?.own,
    ).toEqual(own);
  });

  it("knows nothing of the user's own settings when Claude Code does not tell where its settings come from", () => {
    expect(
      listingOf({ listModels: { models: [OPUS] }, settings: null })?.own,
    ).toBeNull();
    expect(
      listingOf({ listModels: { models: [OPUS] }, settings: { applied: {} } })
        ?.own,
    ).toBeNull();
  });

  it("drops the default row, and takes its resolved model when the settings name none", () => {
    const listing = listingOf({
      listModels: {
        models: [
          {
            value: "default",
            displayName: "Default (recommended)",
            resolvedModel: "opus",
          },
          OPUS,
        ],
      },
      settings: null,
    });

    expect(listing?.models.map((model) => model.value)).toEqual(["opus"]);
    expect(listing?.defaultModel).toBe("opus");
  });

  it("names no default when neither the settings nor a default row do", () => {
    expect(
      listingOf({
        listModels: { models: [OPUS] },
        settings: { applied: {} },
      })?.defaultModel,
    ).toBeNull();
    expect(
      listingOf({ listModels: { models: [OPUS] }, settings: "garbled" })
        ?.defaultModel,
    ).toBeNull();
  });

  it("keeps a disabled model, marked", () => {
    expect(
      listingOf({
        listModels: { models: [{ ...SONNET, disabled: true }] },
        settings: null,
      })?.models[0]?.disabled,
    ).toBe(true);
  });

  it.each([
    ["without a value", { displayName: "Ghost" }],
    ["without a display name", { value: "ghost" }],
    ["with an empty display name", { value: "ghost", displayName: " " }],
    ["with a value out of the model schema", { value: "-x", displayName: "X" }],
    ["with a value with a space", { value: "a b", displayName: "X" }],
    [
      "with a value longer than 200 characters",
      { value: `m${"x".repeat(200)}`, displayName: "X" },
    ],
    ["that is no object", "opus"],
  ])("drops a row %s", (_title, row) => {
    expect(
      listingOf({
        listModels: { models: [row, OPUS] },
        settings: null,
      })?.models.map((model) => model.value),
    ).toEqual(["opus"]);
  });

  it("keeps the first of two rows with the same value", () => {
    const listing = listingOf({
      listModels: { models: [OPUS, { ...OPUS, displayName: "Opus again" }] },
      settings: null,
    });

    expect(listing?.models.map((model) => model.displayName)).toEqual(["Opus"]);
  });

  it("keeps a value with a 1M context suffix as it is", () => {
    expect(
      listingOf({
        listModels: {
          models: [{ value: "opus[1m]", displayName: "Opus (1M context)" }],
        },
        settings: null,
      })?.models[0]?.value,
    ).toBe("opus[1m]");
  });

  it("keeps the first 100 models, and cuts long names and descriptions", () => {
    const models = Array.from({ length: 101 }, (_, index) => ({
      value: `model-${String(index)}`,
      displayName: "N".repeat(150),
      description: "D".repeat(400),
    }));

    const listing = listingOf({ listModels: { models }, settings: null });

    expect(listing?.models).toHaveLength(100);
    expect(listing?.models[0]?.displayName).toHaveLength(100);
    expect(listing?.models[0]?.description).toHaveLength(300);
    expect(listing?.models.at(-1)?.value).toBe("model-99");
  });

  it("reads an empty or missing description as none", () => {
    const listing = listingOf({
      listModels: {
        models: [
          { value: "a", displayName: "A", description: "" },
          { value: "b", displayName: "B" },
        ],
      },
      settings: null,
    });

    expect(listing?.models.map((model) => model.description)).toEqual([
      null,
      null,
    ]);
  });

  it.each([
    {
      title: "the known levels it lists, in order",
      fields: { supportedEffortLevels: ["max", "ultra", "low"] },
      levels: ["low", "max"],
    },
    {
      title: "all five when it supports effort without listing levels",
      fields: { supportsEffort: true },
      levels: ["low", "medium", "high", "xhigh", "max"],
    },
    {
      title: "none when it does not support effort",
      fields: { supportsEffort: false, supportedEffortLevels: ["low"] },
      levels: [],
    },
    { title: "none when it says nothing of effort", fields: {}, levels: [] },
  ])("gives a model $title", ({ fields, levels }) => {
    expect(
      listingOf({
        listModels: {
          models: [{ value: "m", displayName: "M", ...fields }],
        },
        settings: null,
      })?.models[0]?.effortLevels,
    ).toEqual(levels);
  });

  it.each([
    ["no models field", {}],
    ["a models field that is no list", { models: "opus" }],
    ["no response at all", null],
  ])("reads no listing from %s", (_title, listModels) => {
    expect(listingOf({ listModels, settings: null })).toBeNull();
  });
});
