import { Injectable } from "@nestjs/common";
import { EventsHandler, type IEventHandler } from "@nestjs/cqrs";
import type { LoggerPort } from "@repo/core/modules/logging/adapters/logger/logger.port";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import { scriptRunIdOf } from "@repo/core/modules/script/domain/script-run/script-run.aggregate";
import {
  type ScriptInput,
  ScriptService,
} from "@repo/core/modules/script/script.service";
import { ScriptRunnerService } from "@repo/core/modules/script/services/script-runner/script-runner.service";
import { ScriptRunningService } from "@repo/core/modules/script/services/script-running/script-running.service";
import { ScriptWatchService } from "@repo/core/modules/script/services/script-watch/script-watch.service";
import { TaskRelaunchAskedEvent } from "@repo/core/modules/task/domain/task/task-relaunch-asked.event";
import { TaskStateChangedEvent } from "@repo/core/modules/task/domain/task/task-state-changed.event";

interface Turn {
  run: ScriptInput;
  heldOnTime: boolean;
  goesOn: (overtaken: Promise<void>) => Promise<boolean>;
}

type TurnEvent = TaskStateChangedEvent | TaskRelaunchAskedEvent;

@EventsHandler(TaskStateChangedEvent, TaskRelaunchAskedEvent)
@Injectable()
export class ScriptTurnService implements IEventHandler<TurnEvent> {
  private readonly turns = new Map<string, Promise<void>>();
  private readonly newest = new Map<string, PromiseWithResolvers<void>>();
  private readonly logger: LoggerPort;

  public constructor(
    private readonly scripts: ScriptService,
    private readonly runner: ScriptRunnerService,
    private readonly watch: ScriptWatchService,
    private readonly running: ScriptRunningService,
    logging: LoggingService,
  ) {
    this.logger = logging.child({ context: "script" });
  }

  public async handle(event: TurnEvent): Promise<void> {
    if (event instanceof TaskStateChangedEvent) {
      await this.turn(event);
    } else if ((await this.running.runningOf(event.taskId)) === "stopped") {
      await this.turn(new TaskStateChangedEvent(event.taskId, "on"));
    }
  }

  private turn({ taskId, state }: TaskStateChangedEvent): Promise<void> {
    const run: ScriptInput =
      state === "off"
        ? { taskId, script: "teardown" }
        : { taskId, script: "launch" };
    return this.inTurn({
      run,
      heldOnTime: this.watch.hold(scriptRunIdOf(taskId, run.script)),
      goesOn:
        state === "off"
          ? async () => {
              await this.runner.stop(taskId);
              return true;
            }
          : (overtaken) =>
              Promise.race([
                this.watch
                  .ended(scriptRunIdOf(taskId, "teardown"))
                  .then(() => true),
                overtaken.then(() => false),
              ]),
    });
  }

  private inTurn(turn: Turn): Promise<void> {
    const { taskId } = turn.run;
    this.newest.get(taskId)?.resolve();
    const overtaken = Promise.withResolvers<void>();
    this.newest.set(taskId, overtaken);
    const previous = this.turns.get(taskId) ?? Promise.resolve();
    const applied = previous
      .catch(() => undefined)
      .then(async () => this.apply(turn, overtaken.promise));
    this.turns.set(taskId, applied);
    return applied
      .catch((error: unknown) => {
        this.logger.error("a turn of a task could not be applied", {
          err: error,
        });
      })
      .finally(() => {
        if (this.turns.get(taskId) === applied) {
          this.turns.delete(taskId);
        }
        if (this.newest.get(taskId) === overtaken) {
          this.newest.delete(taskId);
        }
      });
  }

  private async apply(
    { run, heldOnTime, goesOn }: Turn,
    overtaken: Promise<void>,
  ): Promise<void> {
    const key = scriptRunIdOf(run.taskId, run.script);
    let held = heldOnTime;
    try {
      if (!(await goesOn(overtaken))) {
        return;
      }
      held ||= this.watch.hold(key);
      if (held) {
        held = false;
        await this.scripts.runHeld(run);
      }
    } finally {
      if (held) {
        this.watch.end(key);
      }
    }
  }
}
