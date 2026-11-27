import { Inject, Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import type { LoggerPort } from "@repo/core/modules/logging/adapters/logger/logger.port";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import { ServerService } from "@repo/core/modules/server/server.service";
import {
  SYNC_PORT,
  type SyncPort,
} from "@repo/core/modules/sync/adapters/sync/sync.port";
import { WakeSyncCommand } from "@repo/core/modules/sync/commands/wake-sync/wake-sync.command";
import { SyncPokeService } from "@repo/core/modules/sync/services/sync-poke/sync-poke.service";

@CommandHandler(WakeSyncCommand)
@Injectable()
export class WakeSyncCommandHandler implements ICommandHandler<WakeSyncCommand> {
  private readonly logger: LoggerPort;

  public constructor(
    @Inject(SYNC_PORT) private readonly sync: SyncPort,
    private readonly pokes: SyncPokeService,
    private readonly server: ServerService,
    logging: LoggingService,
  ) {
    this.logger = logging.child({ context: "sync" });
  }

  public async execute(_command: WakeSyncCommand): Promise<void> {
    if ((await this.sync.mode()) === "solo") {
      return;
    }
    this.pokes.close();
    await this.server.check().catch((error: unknown) => {
      this.logger.warn("the server could not be checked after a wake", {
        err: error,
      });
    });
  }
}
