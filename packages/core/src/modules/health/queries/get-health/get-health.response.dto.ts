import type {
  HealthChecks,
  HealthStatus,
} from "@repo/core/modules/health/domain/health-report/health-report.vo";

export { HEALTH_STATUS } from "@repo/core/modules/health/domain/health-report/health-report.vo";

export interface GetHealthResponseDto {
  status: HealthStatus;
  checks: HealthChecks;
}
