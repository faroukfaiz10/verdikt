import { CLAUDE_EFFORTS } from "@repo/core/modules/claude-code/adapters/claude-code/claude-models.constants";
import { z } from "zod";

export const MODEL_LIST_FILE_VERSION = 1;

const effortSchema = z.enum(CLAUDE_EFFORTS);

export const keptModelListFileSchema = z.object({
  version: z.literal(MODEL_LIST_FILE_VERSION),
  readAt: z.iso.datetime(),
  claude: z.object({ path: z.string(), version: z.string() }),
  defaultModel: z.string().nullable(),
  own: z
    .object({ theme: z.string().nullable(), hooksOff: z.boolean() })
    .nullable()
    .default(null),
  models: z.array(
    z.object({
      value: z.string(),
      displayName: z.string(),
      description: z.string().nullable(),
      effortLevels: z.array(effortSchema),
      supportsFastMode: z.boolean(),
      disabled: z.boolean(),
      resolvedModel: z.string().nullable().default(null),
    }),
  ),
});

export type KeptModelListFile = z.infer<typeof keptModelListFileSchema>;
