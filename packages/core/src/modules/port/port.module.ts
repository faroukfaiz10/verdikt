import { Module } from "@nestjs/common";
import { CoreDatabaseModule } from "@repo/core/modules/database/database.module";
import { PortRangeRepository } from "@repo/core/modules/port/database/port-range/port-range.repository";
import { PORT_RANGE_REPOSITORY } from "@repo/core/modules/port/database/port-range/port-range.repository.port";
import { PORT_DB } from "@repo/core/modules/port/database/port.tables";
import { PortRangeDomainService } from "@repo/core/modules/port/domain/services/port-range/port-range.domain-service";
import { PortService } from "@repo/core/modules/port/port.service";

@Module({
  providers: [
    CoreDatabaseModule.provideTables(PORT_DB),
    { provide: PORT_RANGE_REPOSITORY, useClass: PortRangeRepository },
    PortRangeDomainService,
    PortService,
  ],
  exports: [PortService],
})
export class CorePortModule {}
