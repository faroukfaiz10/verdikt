import type { Compatibility } from "@repo/server-contract/compatibility.contract";

import { GetCompatibilityQuery } from "~/compatibility/queries/get-compatibility/get-compatibility.query";
import type { GetCompatibilityResponseDto } from "~/compatibility/queries/get-compatibility/get-compatibility.response.dto";

export function toGetCompatibilityQuery(): GetCompatibilityQuery {
  return new GetCompatibilityQuery();
}

export function toCompatibility(
  compatibility: GetCompatibilityResponseDto,
): Compatibility {
  return {
    server: {
      version: compatibility.serverVersion,
      protocol: compatibility.protocol,
    },
    app: {
      minProtocol: compatibility.minAppProtocol,
      minVersion: compatibility.minAppVersion,
    },
    features: compatibility.features,
  };
}
