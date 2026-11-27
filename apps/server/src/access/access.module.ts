import { Module } from "@nestjs/common";
import { APP_GUARD, DiscoveryModule } from "@nestjs/core";

import { AccessGuard } from "~/access/access.guard";
import { AccessPolicy } from "~/access/access.policy";
import { AccessService } from "~/access/access.service";

@Module({
  imports: [DiscoveryModule],
  providers: [
    AccessPolicy,
    AccessService,
    { provide: APP_GUARD, useClass: AccessGuard },
  ],
  exports: [AccessService],
})
export class AccessModule {}
