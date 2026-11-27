import { Module } from "@nestjs/common";
import { CoreDatabaseModule } from "@repo/core/modules/database/database.module";
import { HEALTH_DB } from "@repo/core/modules/health/database/health.tables";
import { GetHealthQueryHandler } from "@repo/core/modules/health/queries/get-health/get-health.query-handler";

@Module({
  providers: [
    CoreDatabaseModule.provideTables(HEALTH_DB),
    GetHealthQueryHandler,
  ],
})
export class CoreHealthModule {}
