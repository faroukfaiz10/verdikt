import type { AuthSessionTable } from "@repo/db/postgres/tables/auth-session.table";
import type { Insertable } from "kysely";

import { SESSION_LIFETIME_SECONDS } from "~/auth/auth.constants";
import type { SessionDevice } from "~/auth/session-device";

export interface SessionHolder {
  id: string;
  credentialVersion: number;
}

export interface SessionGrantProps {
  id: string;
  token: string;
  at: Date;
  device: SessionDevice;
}

export class SessionGrant {
  public constructor(private readonly props: SessionGrantProps) {}

  public get token(): string {
    return this.props.token;
  }

  public get expiresAt(): Date {
    return new Date(this.props.at.getTime() + SESSION_LIFETIME_SECONDS * 1000);
  }

  public rowFor(member: SessionHolder): Insertable<AuthSessionTable> {
    return {
      id: this.props.id,
      token: this.props.token,
      expires_at: this.expiresAt,
      created_at: this.props.at,
      updated_at: this.props.at,
      user_id: member.id,
      device_name: this.props.device.deviceName,
      app_version: this.props.device.appVersion,
      credential_version: member.credentialVersion,
    };
  }
}
