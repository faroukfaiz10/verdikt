import type { AuthAccountTable } from "@repo/db/postgres/tables/auth-account.table";
import type { Updateable } from "kysely";

import { CREDENTIAL_PROVIDER_ID } from "~/auth/auth.constants";

export class PasswordRemoval {
  public readonly providerId = CREDENTIAL_PROVIDER_ID;

  public constructor(private readonly at: Date) {}

  public row(): Updateable<AuthAccountTable> {
    return { password: null, updated_at: this.at };
  }
}
