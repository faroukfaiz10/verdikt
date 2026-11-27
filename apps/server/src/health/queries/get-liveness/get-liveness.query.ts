import { Query } from "@nestjs/cqrs";

import type { GetLivenessResponseDto } from "~/health/queries/get-liveness/get-liveness.response.dto";

export class GetLivenessQuery extends Query<GetLivenessResponseDto> {}
