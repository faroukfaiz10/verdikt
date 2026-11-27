import { Query } from "@nestjs/cqrs";
import type { GetAccessLinkResponseDto } from "@repo/core/modules/server/queries/get-access-link/get-access-link.response.dto";

export class GetAccessLinkQuery extends Query<GetAccessLinkResponseDto> {}
