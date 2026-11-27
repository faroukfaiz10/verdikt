import { Module } from "@nestjs/common";
import { CoreConfigService } from "@repo/core/modules/config/config.service";
import { CliGitAdapter } from "@repo/core/modules/git/adapters/git/cli-git.adapter";
import { FakeGitAdapter } from "@repo/core/modules/git/adapters/git/fake-git.adapter";
import {
  GIT_PORT,
  type GitPort,
} from "@repo/core/modules/git/adapters/git/git.port";
import { GitService } from "@repo/core/modules/git/git.service";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import { ProcessService } from "@repo/core/modules/process/process.service";
import { ShellEnvironmentService } from "@repo/core/modules/shell-environment/shell-environment.service";

@Module({
  providers: [
    {
      provide: GIT_PORT,
      useFactory: (
        config: CoreConfigService,
        processes: ProcessService,
        shell: ShellEnvironmentService,
        logging: LoggingService,
      ): GitPort =>
        config.getAdapterMode() === "fake"
          ? new FakeGitAdapter()
          : new CliGitAdapter({
              processes,
              shell,
              logger: logging.child({ context: "git" }),
            }),
      inject: [
        CoreConfigService,
        ProcessService,
        ShellEnvironmentService,
        LoggingService,
      ],
    },
    GitService,
  ],
  exports: [GitService],
})
export class CoreGitModule {}
