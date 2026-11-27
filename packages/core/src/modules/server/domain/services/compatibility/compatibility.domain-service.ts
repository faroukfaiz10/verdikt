import { Injectable } from "@nestjs/common";
import type {
  AppCompatibility,
  ServerCompatibility,
  ServerIncompatibility,
} from "@repo/core/modules/server/domain/server/server.types";
import {
  APP_PROTOCOL,
  SERVER_FLOOR,
} from "@repo/core/modules/server/domain/services/compatibility/compatibility.catalog";

@Injectable()
export class CompatibilityDomainService {
  public judge(
    release: string,
    server: ServerCompatibility,
  ): ServerIncompatibility | null {
    return this.compare(
      { release, protocol: APP_PROTOCOL, serverFloor: SERVER_FLOOR },
      server,
    );
  }

  public compare(
    app: AppCompatibility,
    server: ServerCompatibility,
  ): ServerIncompatibility | null {
    if (app.protocol < server.appFloor.protocol) {
      return {
        outdated: "app",
        version: app.release,
        neededVersion: server.appFloor.release,
      };
    }
    if (server.protocol < app.serverFloor.protocol) {
      return {
        outdated: "server",
        version: server.release,
        neededVersion: app.serverFloor.release,
      };
    }
    return null;
  }

  public same(
    one: ServerIncompatibility | null,
    other: ServerIncompatibility | null,
  ): boolean {
    if (one === null || other === null) {
      return one === other;
    }
    return (
      one.outdated === other.outdated &&
      one.version === other.version &&
      one.neededVersion === other.neededVersion
    );
  }
}
