import { Module } from "@nestjs/common";
import { CoreDatabaseModule } from "@repo/core/modules/database/database.module";

import { AuthService } from "~/auth/auth.service";
import { AuthSecretRepository } from "~/auth/database/auth-secret.repository";
import { AUTH_DB } from "~/auth/database/auth.tables";
import { SignInMiddleware } from "~/auth/sign-in.middleware";

@Module({
  providers: [
    CoreDatabaseModule.provideTables(AUTH_DB),
    AuthSecretRepository,
    AuthService,
    SignInMiddleware,
  ],
  exports: [AuthService, SignInMiddleware],
})
export class AuthModule {}
