import { Query } from "@nestjs/cqrs";

import type { ListDevicesResponseDto } from "~/accounts/queries/list-devices/list-devices.response.dto";

export interface ListDevicesProps {
  memberId: string;
  sessionId: string;
}

export class ListDevicesQuery extends Query<ListDevicesResponseDto> {
  public constructor(public readonly props: ListDevicesProps) {
    super();
  }
}
