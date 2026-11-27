import { FindNewerReleaseQuery } from "@repo/core/modules/release/queries/find-newer-release/find-newer-release.query";
import type { FindNewerReleaseResponseDto } from "@repo/core/modules/release/queries/find-newer-release/find-newer-release.response.dto";
import type { NewerRelease } from "@repo/sdk";

export function toFindNewerReleaseQuery(): FindNewerReleaseQuery {
  return new FindNewerReleaseQuery();
}

export function toNewerRelease(
  found: FindNewerReleaseResponseDto | null,
): NewerRelease {
  if (found === null) return null;
  return {
    version: found.version,
    url: found.url,
  };
}
