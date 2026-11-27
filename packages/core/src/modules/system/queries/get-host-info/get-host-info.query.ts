import { Query } from "@nestjs/cqrs";
import type { GetHostInfoResponseDto } from "@repo/core/modules/system/queries/get-host-info/get-host-info.response.dto";

export class GetHostInfoQuery extends Query<GetHostInfoResponseDto> {}
