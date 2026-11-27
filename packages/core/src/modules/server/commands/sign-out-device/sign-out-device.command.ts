import { Command } from "@nestjs/cqrs";

export interface SignOutDeviceProps {
  deviceId: string;
}

export class SignOutDeviceCommand extends Command<void> {
  public constructor(public readonly props: SignOutDeviceProps) {
    super();
  }
}
