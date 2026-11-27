import { z } from "zod";

const sentSchema = z.object({
  sent: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
});

export const fakeSyncScriptSchema = z.object({
  upload: z.object({ tasks: sentSchema, documents: sentSchema }).nullable(),
  waiting: z.number().int().nonnegative().default(0),
  lastSyncedAt: z.iso.datetime().nullable().default(null),
});

export type FakeSyncScript = z.infer<typeof fakeSyncScriptSchema>;

export type FakeSyncScriptInput = z.input<typeof fakeSyncScriptSchema>;
