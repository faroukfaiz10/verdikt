import { Module } from "@nestjs/common";
import { CoreConfigService } from "@repo/core/modules/config/config.service";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import {
  DETECTED_APPS_PORT,
  type DetectedAppsPort,
} from "@repo/core/modules/open-in/adapters/detected-apps/detected-apps.port";
import { FakeDetectedAppsAdapter } from "@repo/core/modules/open-in/adapters/detected-apps/fake-detected-apps.adapter";
import { LaunchServicesDetectedAppsAdapter } from "@repo/core/modules/open-in/adapters/detected-apps/launch-services-detected-apps.adapter";
import { FakeLauncherAdapter } from "@repo/core/modules/open-in/adapters/launcher/fake-launcher.adapter";
import {
  LAUNCHER_PORT,
  type LauncherPort,
} from "@repo/core/modules/open-in/adapters/launcher/launcher.port";
import { ProcessLauncherAdapter } from "@repo/core/modules/open-in/adapters/launcher/process-launcher.adapter";
import { InMemoryOpenInDiskAdapter } from "@repo/core/modules/open-in/adapters/open-in-disk/in-memory-open-in-disk.adapter";
import { NodeOpenInDiskAdapter } from "@repo/core/modules/open-in/adapters/open-in-disk/node-open-in-disk.adapter";
import {
  OPEN_IN_DISK_PORT,
  type OpenInDiskPort,
} from "@repo/core/modules/open-in/adapters/open-in-disk/open-in-disk.port";
import { OpenFileCommandHandler } from "@repo/core/modules/open-in/commands/open-file/open-file.command-handler";
import { OpenTaskCommandHandler } from "@repo/core/modules/open-in/commands/open-task/open-task.command-handler";
import { SaveOpenInCommandHandler } from "@repo/core/modules/open-in/commands/save-open-in/save-open-in.command-handler";
import { OpenInLaunchDomainService } from "@repo/core/modules/open-in/domain/services/open-in-launch/open-in-launch.domain-service";
import { OpenInListDomainService } from "@repo/core/modules/open-in/domain/services/open-in-list/open-in-list.domain-service";
import { OpenInService } from "@repo/core/modules/open-in/open-in.service";
import { ListOpenInQueryHandler } from "@repo/core/modules/open-in/queries/list-open-in/list-open-in.query-handler";
import { OpenInReaderService } from "@repo/core/modules/open-in/services/open-in-reader/open-in-reader.service";
import { CorePreferenceModule } from "@repo/core/modules/preference/preference.module";
import { ProcessService } from "@repo/core/modules/process/process.service";
import { ShellEnvironmentService } from "@repo/core/modules/shell-environment/shell-environment.service";
import { CoreWorktreeModule } from "@repo/core/modules/worktree/worktree.module";

const LAUNCH_SETTLE_MS = 1000;

@Module({
  imports: [CorePreferenceModule, CoreWorktreeModule],
  providers: [
    {
      provide: DETECTED_APPS_PORT,
      useFactory: (
        config: CoreConfigService,
        processes: ProcessService,
        logging: LoggingService,
      ): DetectedAppsPort =>
        config.getAdapterMode() === "fake"
          ? new FakeDetectedAppsAdapter()
          : new LaunchServicesDetectedAppsAdapter(
              processes,
              logging.child({ context: "open-in" }),
            ),
      inject: [CoreConfigService, ProcessService, LoggingService],
    },
    {
      provide: LAUNCHER_PORT,
      useFactory: (
        config: CoreConfigService,
        processes: ProcessService,
        shell: ShellEnvironmentService,
      ): LauncherPort =>
        config.getAdapterMode() === "fake"
          ? new FakeLauncherAdapter()
          : new ProcessLauncherAdapter(processes, shell, {
              openBin: config.getOpenBin(),
              settleMs: LAUNCH_SETTLE_MS,
            }),
      inject: [CoreConfigService, ProcessService, ShellEnvironmentService],
    },
    {
      provide: OPEN_IN_DISK_PORT,
      useFactory: (config: CoreConfigService): OpenInDiskPort =>
        config.getAdapterMode() === "fake"
          ? new InMemoryOpenInDiskAdapter()
          : new NodeOpenInDiskAdapter(),
      inject: [CoreConfigService],
    },
    OpenInListDomainService,
    OpenInLaunchDomainService,
    OpenInReaderService,
    OpenInService,
    ListOpenInQueryHandler,
    SaveOpenInCommandHandler,
    OpenTaskCommandHandler,
    OpenFileCommandHandler,
  ],
  exports: [OpenInService],
})
export class CoreOpenInModule {}
