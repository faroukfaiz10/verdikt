import type { AuthAccountTable } from "@repo/db/postgres/tables/auth-account.table";
import type { Insertable, Updateable } from "kysely";

import { CREDENTIAL_PROVIDER_ID } from "~/auth/auth.constants";

export interface PasswordCredentialProps {
  id: string;
  passwordHash: string;
  at: Date;
}

export class PasswordCredential {
  public readonly providerId = CREDENTIAL_PROVIDER_ID;

  public constructor(private readonly props: PasswordCredentialProps) {}

  public rowFor(memberId: string): Insertable<AuthAccountTable> {
    return {
      id: this.props.id,
      account_id: memberId,
      provider_id: CREDENTIAL_PROVIDER_ID,
      user_id: memberId,
      password: this.props.passwordHash,
      created_at: this.props.at,
      updated_at: this.props.at,
    };
  }

  public newPassword(): Updateable<AuthAccountTable> {
    return { password: this.props.passwordHash, updated_at: this.props.at };
  }
}
