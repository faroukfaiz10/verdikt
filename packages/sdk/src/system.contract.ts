import { oc } from "@orpc/contract";
import { z } from "zod";

export const releaseChannelSchema = z.enum(["stable", "beta", "test", "dev"]);

export const hostInfoSchema = z.strictObject({
  version: z.string(),
  channel: releaseChannelSchema,
  platform: z.string(),
  pid: z.number().int(),
  startedAt: z.iso.datetime(),
  bootMs: z.number().nullable(),
});

export const systemContract = {
  info: oc.output(hostInfoSchema),
};

export type ReleaseChannel = z.infer<typeof releaseChannelSchema>;

export type HostInfo = z.infer<typeof hostInfoSchema>;
