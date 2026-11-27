import {
  type BeforeApplicationShutdown,
  Inject,
  Injectable,
  type OnApplicationShutdown,
} from "@nestjs/common";

import {
  CHANGE_FEED_LIFECYCLE,
  type ChangeFeedLifecycle,
} from "~/sync/adapters/change-feed/change-feed.port";
import { type PokeAttachOptions, PokeGateway } from "~/sync/poke/poke.gateway";

@Injectable()
export class SyncService
  implements BeforeApplicationShutdown, OnApplicationShutdown
{
  public constructor(
    private readonly poke: PokeGateway,
    @Inject(CHANGE_FEED_LIFECYCLE) private readonly feed: ChangeFeedLifecycle,
  ) {}

  public attachPoke(options: PokeAttachOptions): void {
    this.poke.attach(options);
  }

  public async startPoke(): Promise<void> {
    await this.feed.start();
    this.poke.open();
  }

  public beforeApplicationShutdown(): void {
    this.poke.close();
  }

  public onApplicationShutdown(): Promise<void> {
    return this.feed.stop();
  }
}
