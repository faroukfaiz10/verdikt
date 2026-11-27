import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";

import { SignOutDeviceCommand } from "~/accounts/commands/sign-out-device/sign-out-device.command";
import { DevicesService } from "~/accounts/devices.service";

@CommandHandler(SignOutDeviceCommand)
@Injectable()
export class SignOutDeviceCommandHandler implements ICommandHandler<SignOutDeviceCommand> {
  public constructor(private readonly devices: DevicesService) {}

  public execute({ props }: SignOutDeviceCommand): Promise<void> {
    return this.devices.signOut(props);
  }
}
