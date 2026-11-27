import { oc } from "@orpc/contract";
import { z } from "zod";

export const publishedReleaseSchema = z.strictObject({
  version: z.string(),
  url: z.url(),
});

export const newerReleaseSchema = publishedReleaseSchema.nullable();

export const releaseContract = {
  newer: oc.output(newerReleaseSchema),
};

export type PublishedRelease = z.infer<typeof publishedReleaseSchema>;

export type NewerRelease = z.infer<typeof newerReleaseSchema>;
