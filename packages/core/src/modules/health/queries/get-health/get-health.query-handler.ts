import { Inject, Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import {
  HEALTH_DB,
  type HealthDb,
} from "@repo/core/modules/health/database/health.tables";
import {
  HEALTH_STATUS,
  HealthReportVO,
  type HealthStatus,
} from "@repo/core/modules/health/domain/health-report/health-report.vo";
import { GetHealthQuery } from "@repo/core/modules/health/queries/get-health/get-health.query";
import type { GetHealthResponseDto } from "@repo/core/modules/health/queries/get-health/get-health.response.dto";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import { sql } from "kysely";

export const DATABASE_CHECK_TIMEOUT_MS = 2000;

@QueryHandler(GetHealthQuery)
@Injectable()
export class GetHealthQueryHandler implements IQueryHandler<GetHealthQuery> {
  public constructor(
    @Inject(HEALTH_DB) private readonly db: HealthDb,
    private readonly logger: LoggingService,
  ) {}

  public async execute(_query: GetHealthQuery): Promise<GetHealthResponseDto> {
    const report = new HealthReportVO({
      checks: { database: await this.checkDatabase() },
    });

    return { status: report.status, checks: report.checks };
  }

  private async checkDatabase(): Promise<HealthStatus> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(
        () => reject(new Error("database check timed out")),
        DATABASE_CHECK_TIMEOUT_MS,
      );
    });

    try {
      await Promise.race([sql`select 1`.execute(this.db), timeout]);
      return HEALTH_STATUS.UP;
    } catch (error) {
      this.logger.warn("database health check failed", { err: error });
      return HEALTH_STATUS.DOWN;
    } finally {
      clearTimeout(timer);
    }
  }
}
