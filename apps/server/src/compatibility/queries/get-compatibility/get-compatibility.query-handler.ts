import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { CoreConfigService } from "@repo/core/modules/config/config.service";
import {
  CONVERSATIONS_FEATURE,
  CURRENT_PROTOCOL,
  FEATURES,
  floorOf,
  MIN_APP_PROTOCOL,
} from "@repo/server-contract/protocol";

import { GetCompatibilityQuery } from "~/compatibility/queries/get-compatibility/get-compatibility.query";
import type { GetCompatibilityResponseDto } from "~/compatibility/queries/get-compatibility/get-compatibility.response.dto";

@QueryHandler(GetCompatibilityQuery)
@Injectable()
export class GetCompatibilityQueryHandler implements IQueryHandler<GetCompatibilityQuery> {
  public constructor(private readonly config: CoreConfigService) {}

  public execute(
    _query: GetCompatibilityQuery,
  ): Promise<GetCompatibilityResponseDto> {
    const override = this.config.getCompatibilityOverride();
    const minAppProtocol = override.minAppProtocol ?? MIN_APP_PROTOCOL;
    return Promise.resolve({
      serverVersion: this.config.getAppVersion(),
      protocol: override.protocol ?? CURRENT_PROTOCOL,
      minAppProtocol,
      minAppVersion:
        override.minAppVersion ?? floorOf(minAppProtocol).firstAppVersion,
      features:
        this.config.getConversationsMaxBytes() > 0
          ? [...FEATURES, CONVERSATIONS_FEATURE]
          : [...FEATURES],
    });
  }
}
