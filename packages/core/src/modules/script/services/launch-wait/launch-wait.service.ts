import { Injectable } from "@nestjs/common";
import { scriptRunIdOf } from "@repo/core/modules/script/domain/script-run/script-run.aggregate";
import type { ScriptRunStateResponseDto } from "@repo/core/modules/script/mappers/script-run.response.dto";
import { ScriptViewService } from "@repo/core/modules/script/services/script-view/script-view.service";
import { ScriptWatchService } from "@repo/core/modules/script/services/script-watch/script-watch.service";
import { TaskService } from "@repo/core/modules/task/task.service";

export type LaunchEnd = "passed" | "absent" | "off";

export interface LaunchWait {
  signal: AbortSignal;
  start: () => Promise<void>;
}

function abortion(signal: AbortSignal): Promise<never> {
  return new Promise((_resolve, reject) => {
    const fail = (): void => {
      reject(signal.reason);
    };
    if (signal.aborted) {
      fail();
      return;
    }
    signal.addEventListener("abort", fail, { once: true });
  });
}

@Injectable()
export class LaunchWaitService {
  public constructor(
    private readonly watch: ScriptWatchService,
    private readonly views: ScriptViewService,
    private readonly tasks: TaskService,
  ) {}

  public async ended(
    taskId: string,
    { signal, start }: LaunchWait,
  ): Promise<LaunchEnd> {
    const launch = scriptRunIdOf(taskId, "launch");
    const floor =
      this.watch.opens(launch) - (this.watch.status(launch) === null ? 0 : 1);
    await start();
    for (;;) {
      signal.throwIfAborted();
      const end = await this.nextEnd(taskId, {
        signal,
        fresh: () => this.watch.opens(launch) > floor,
      });
      if (end !== null) {
        return end;
      }
    }
  }

  private async nextEnd(
    taskId: string,
    { signal, fresh }: { signal: AbortSignal; fresh: () => boolean },
  ): Promise<LaunchEnd | null> {
    const round = new AbortController();
    const wake = AbortSignal.any([signal, round.signal]);
    const opened = Promise.race([
      this.watch.begun(scriptRunIdOf(taskId, "launch"), wake),
      this.watch.begun(scriptRunIdOf(taskId, "teardown"), wake),
    ]);
    try {
      const last = await Promise.race([
        this.lastStateOf(taskId),
        abortion(wake),
      ]);
      if (fresh() && (last?.status === "passed" || last?.status === "absent")) {
        return last.status;
      }
      if ((await this.tasks.stateOf(taskId)) === "off") {
        return "off";
      }
      await opened;
      return null;
    } finally {
      round.abort();
    }
  }

  private async lastStateOf(
    taskId: string,
  ): Promise<ScriptRunStateResponseDto | null> {
    let last: ScriptRunStateResponseDto | null = null;
    for await (const change of this.views.watchRun({
      taskId,
      script: "launch",
      after: 0,
    })) {
      last = change.state ?? last;
    }
    return last;
  }
}
