import type { ProtocolFloor } from "@repo/core/modules/server/domain/server/server.types";
import {
  CURRENT_PROTOCOL,
  floorOf,
  MIN_SERVER_PROTOCOL,
} from "@repo/server-contract/protocol";

export const APP_PROTOCOL = CURRENT_PROTOCOL;

export const SERVER_FLOOR: ProtocolFloor = {
  protocol: MIN_SERVER_PROTOCOL,
  release: floorOf(MIN_SERVER_PROTOCOL).firstServerVersion,
};
