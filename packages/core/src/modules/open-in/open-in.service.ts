import { Inject, Injectable } from "@nestjs/common";
import {
  LAUNCHER_PORT,
  type LauncherPort,
} from "@repo/core/modules/open-in/adapters/launcher/launcher.port";
import { FINDER_APP } from "@repo/core/modules/open-in/domain/open-in/open-in.catalog";
import { OpenInLaunchDomainService } from "@repo/core/modules/open-in/domain/services/open-in-launch/open-in-launch.domain-service";

@Injectable()
export class OpenInService {
  public constructor(
    private readonly launch: OpenInLaunchDomainService,
    @Inject(LAUNCHER_PORT) private readonly launcher: LauncherPort,
  ) {}

  public async reveal(path: string): Promise<void> {
    const outcome = await this.launcher.launch(this.launch.revealPlan(path));
    this.launch.settle(FINDER_APP, outcome);
  }
}
