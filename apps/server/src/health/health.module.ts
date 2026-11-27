import { Module } from "@nestjs/common";

import { AccountsModule } from "~/accounts/accounts.module";
import { GetLivenessController } from "~/health/queries/get-liveness/get-liveness.controller";
import { GetLivenessQueryHandler } from "~/health/queries/get-liveness/get-liveness.query-handler";
import { GetReadinessController } from "~/health/queries/get-readiness/get-readiness.controller";
import { GetReadinessQueryHandler } from "~/health/queries/get-readiness/get-readiness.query-handler";

@Module({
  imports: [AccountsModule],
  controllers: [GetLivenessController, GetReadinessController],
  providers: [GetLivenessQueryHandler, GetReadinessQueryHandler],
})
export class HealthModule {}
