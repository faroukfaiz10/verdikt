import { isAbsolute, join, sep } from "node:path";

import { Inject, Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import {
  LAUNCHER_PORT,
  type LauncherPort,
} from "@repo/core/modules/open-in/adapters/launcher/launcher.port";
import {
  OPEN_IN_DISK_PORT,
  type OpenInDiskPort,
  type ResolvedPath,
} from "@repo/core/modules/open-in/adapters/open-in-disk/open-in-disk.port";
import { OpenFileCommand } from "@repo/core/modules/open-in/commands/open-file/open-file.command";
import type { OpenFileResponseDto } from "@repo/core/modules/open-in/commands/open-file/open-file.response.dto";
import {
  OpenInFolderMissingException,
  OpenInWorktreeNotReadyException,
} from "@repo/core/modules/open-in/domain/open-in/open-in.exceptions";
import { OpenInLaunchDomainService } from "@repo/core/modules/open-in/domain/services/open-in-launch/open-in-launch.domain-service";
import { OpenInListDomainService } from "@repo/core/modules/open-in/domain/services/open-in-list/open-in-list.domain-service";
import { OpenInReaderService } from "@repo/core/modules/open-in/services/open-in-reader/open-in-reader.service";
import { WorktreeService } from "@repo/core/modules/worktree/worktree.service";

const NOT_FOUND: OpenFileResponseDto = {
  outcome: "not-found",
  name: null,
  shown: null,
};

@CommandHandler(OpenFileCommand)
@Injectable()
export class OpenFileCommandHandler implements ICommandHandler<OpenFileCommand> {
  public constructor(
    private readonly worktrees: WorktreeService,
    private readonly reader: OpenInReaderService,
    private readonly list: OpenInListDomainService,
    private readonly launch: OpenInLaunchDomainService,
    @Inject(OPEN_IN_DISK_PORT) private readonly disk: OpenInDiskPort,
    @Inject(LAUNCHER_PORT) private readonly launcher: LauncherPort,
  ) {}

  public async execute({
    props,
  }: OpenFileCommand): Promise<OpenFileResponseDto> {
    const place = await this.worktrees.placeOf(props.taskId);
    if (place === null) {
      throw new OpenInWorktreeNotReadyException(
        "the worktree of the task is not ready",
        { metadata: { taskId: props.taskId } },
      );
    }
    const root = await this.disk.resolve(place.path);
    if (root?.kind !== "directory") {
      throw new OpenInFolderMissingException(
        "the folder of the task is missing",
        { metadata: { taskId: props.taskId } },
      );
    }
    const file = await this.disk.resolve(
      isAbsolute(props.path) ? props.path : join(place.path, props.path),
    );
    if (!this.isFileUnder(file, root.real)) {
      return NOT_FOUND;
    }
    const target = this.list.defaultEditor((await this.reader.read()).items);
    const outcome = await this.launcher.launch(
      this.launch.plan({ target, path: file.real, worktree: place.path }),
    );
    this.launch.settle(target, outcome);
    return {
      outcome: "opened",
      name: target.name,
      shown: this.launch.shown(target, this.disk.shown(file.real)),
    };
  }

  private isFileUnder(
    file: ResolvedPath | null,
    root: string,
  ): file is ResolvedPath {
    return file?.kind === "file" && file.real.startsWith(`${root}${sep}`);
  }
}
