import { Module } from "@nestjs/common";
import { CoreConfigService } from "@repo/core/modules/config/config.service";
import { FakeReleaseAdapter } from "@repo/core/modules/release/adapters/release/fake-release.adapter";
import { GithubReleaseAdapter } from "@repo/core/modules/release/adapters/release/github-release.adapter";
import {
  RELEASE_PORT,
  type ReleasePort,
} from "@repo/core/modules/release/adapters/release/release.port";
import { FindNewerReleaseQueryHandler } from "@repo/core/modules/release/queries/find-newer-release/find-newer-release.query-handler";
import { ReleaseService } from "@repo/core/modules/release/release.service";

const LATEST_RELEASE_URL =
  "https://api.github.com/repos/verdikt-sh/verdikt/releases/latest";
const LATEST_RELEASE_TIMEOUT_MS = 10_000;

@Module({
  providers: [
    {
      provide: RELEASE_PORT,
      useFactory: (config: CoreConfigService): ReleasePort =>
        config.getAdapterMode() === "fake"
          ? new FakeReleaseAdapter()
          : new GithubReleaseAdapter({
              url: LATEST_RELEASE_URL,
              timeoutMs: LATEST_RELEASE_TIMEOUT_MS,
            }),
      inject: [CoreConfigService],
    },
    ReleaseService,
    FindNewerReleaseQueryHandler,
  ],
})
export class CoreReleaseModule {}
