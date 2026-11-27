import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";

import { DevicesService } from "~/accounts/devices.service";
import { ListDevicesQuery } from "~/accounts/queries/list-devices/list-devices.query";
import type { ListDevicesResponseDto } from "~/accounts/queries/list-devices/list-devices.response.dto";

@QueryHandler(ListDevicesQuery)
@Injectable()
export class ListDevicesQueryHandler implements IQueryHandler<ListDevicesQuery> {
  public constructor(private readonly devices: DevicesService) {}

  public async execute({
    props,
  }: ListDevicesQuery): Promise<ListDevicesResponseDto> {
    const listed = await this.devices.list(props);
    return {
      devices: listed.map(({ device, current }) => ({
        id: device.id,
        name: device.name,
        appVersion: device.appVersion,
        signedInAt: device.signedInAt,
        lastActiveAt: device.lastActiveAt,
        current,
      })),
    };
  }
}
