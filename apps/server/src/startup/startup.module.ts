import { Global, Module } from "@nestjs/common";

import { AccountsModule } from "~/accounts/accounts.module";
import { AuthModule } from "~/auth/auth.module";
import { DocumentsModule } from "~/documents/documents.module";
import { StartupService } from "~/startup/startup.service";
import { SyncModule } from "~/sync/sync.module";

@Global()
@Module({
  imports: [AuthModule, AccountsModule, SyncModule, DocumentsModule],
  providers: [StartupService],
  exports: [StartupService],
})
export class StartupModule {}
