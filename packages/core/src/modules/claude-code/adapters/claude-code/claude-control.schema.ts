import { z } from "zod";

export const controlResponseLineSchema = z.object({
  type: z.literal("control_response"),
  response: z.discriminatedUnion("subtype", [
    z.object({
      subtype: z.literal("success"),
      request_id: z.string(),
      response: z.unknown(),
    }),
    z.object({
      subtype: z.literal("error"),
      request_id: z.string(),
      error: z.string(),
    }),
  ]),
});

export const listModelsResponseSchema = z.object({
  models: z.array(z.unknown()),
});

export const listedModelRowSchema = z.object({
  value: z.string(),
  displayName: z.string(),
  description: z.string().nullish(),
  resolvedModel: z.string().nullish(),
  supportsEffort: z.boolean().nullish(),
  supportedEffortLevels: z.array(z.string()).nullish(),
  supportsFastMode: z.boolean().nullish(),
  disabled: z.boolean().nullish(),
});

export const getSettingsResponseSchema = z.object({
  applied: z.object({ model: z.string().nullish() }).nullish(),
  sources: z
    .array(
      z.object({
        source: z.string(),
        settings: z.record(z.string(), z.unknown()),
      }),
    )
    .nullish(),
});

export type ListedModelRow = z.infer<typeof listedModelRowSchema>;
