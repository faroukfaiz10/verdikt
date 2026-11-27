import { Entity } from "@repo/core/libs/ddd/entity.base";

export interface DeviceProps {
  memberId: string;
  name: string | null;
  appVersion: string | null;
}

export class DeviceEntity extends Entity<DeviceProps> {
  public get memberId(): string {
    return this.props.memberId;
  }

  public get name(): string | null {
    return this.props.name;
  }

  public get appVersion(): string | null {
    return this.props.appVersion;
  }

  public get signedInAt(): Date {
    return this.createdAt;
  }

  public get lastActiveAt(): Date {
    return this.updatedAt;
  }
}
