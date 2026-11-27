import { z } from "zod";

export const CONVERSATION_MANIFEST_VERSION = 1;

export const conversationManifestSchema = z.object({
  version: z.literal(CONVERSATION_MANIFEST_VERSION),
  conversationId: z.string(),
  file: z.string(),
  copy: z.string().regex(/^[\w-]+$/u),
  copiedAt: z.iso.datetime(),
  source: z.object({ size: z.number(), mtimeMs: z.number() }),
  bytes: z.number(),
});

export type ConversationManifest = z.infer<typeof conversationManifestSchema>;
