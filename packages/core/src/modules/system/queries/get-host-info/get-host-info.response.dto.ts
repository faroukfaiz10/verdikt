import type { ReleaseChannel } from "@repo/core/modules/config/config.config";

export interface GetHostInfoResponseDto {
  version: string;
  channel: ReleaseChannel;
  platform: string;
  pid: number;
  startedAt: string;
  bootMs: number | null;
}
