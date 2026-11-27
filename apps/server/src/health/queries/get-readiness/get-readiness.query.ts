import { Query } from "@nestjs/cqrs";
import type { GetHealthResponseDto } from "@repo/core/modules/health/queries/get-health/get-health.response.dto";

export class GetReadinessQuery extends Query<GetHealthResponseDto> {}
