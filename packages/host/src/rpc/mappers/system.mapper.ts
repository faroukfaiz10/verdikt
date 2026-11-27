import { GetHostInfoQuery } from "@repo/core/modules/system/queries/get-host-info/get-host-info.query";
import type { GetHostInfoResponseDto } from "@repo/core/modules/system/queries/get-host-info/get-host-info.response.dto";
import type { HostInfo } from "@repo/sdk";

export function toGetHostInfoQuery(): GetHostInfoQuery {
  return new GetHostInfoQuery();
}

export function toHostInfo(info: GetHostInfoResponseDto): HostInfo {
  return {
    version: info.version,
    channel: info.channel,
    platform: info.platform,
    pid: info.pid,
    startedAt: info.startedAt,
    bootMs: info.bootMs,
  };
}
