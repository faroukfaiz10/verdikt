import { LAST_RESORT_SHELL } from "@repo/core/libs/process/shell-environment";
import type { LauncherPort } from "@repo/core/modules/open-in/adapters/launcher/launcher.port";
import type {
  LaunchOutcome,
  LaunchPlan,
} from "@repo/core/modules/open-in/domain/open-in/open-in.types";
import type { ProcessService } from "@repo/core/modules/process/process.service";
import type { ShellEnvironmentService } from "@repo/core/modules/shell-environment/shell-environment.service";

export interface ProcessLauncherOptions {
  openBin: string;
  settleMs: number;
}

function isMissingProgram(error: unknown): boolean {
  return error instanceof Error && Reflect.get(error, "code") === "ENOENT";
}

export class ProcessLauncherAdapter implements LauncherPort {
  public constructor(
    private readonly processes: Pick<ProcessService, "start" | "release">,
    private readonly shell: Pick<ShellEnvironmentService, "agentEnvironment">,
    private readonly options: ProcessLauncherOptions,
  ) {}

  public async launch(plan: LaunchPlan): Promise<LaunchOutcome> {
    const started = await this.processes
      .start({
        owner: { kind: "open-in", id: plan.itemId },
        command: this.commandOf(plan),
        args: this.argsOf(plan),
        cwd: plan.cwd,
        env: plan.env,
        afterExit: "keep",
      })
      .catch((error: unknown) => {
        if (isMissingProgram(error)) {
          return null;
        }
        throw error;
      });
    if (started === null) {
      return { state: "missing" };
    }
    const settled = Promise.withResolvers<null>();
    const timer = setTimeout(() => {
      settled.resolve(null);
    }, this.options.settleMs);
    try {
      const exit = await Promise.race([started.exited, settled.promise]);
      return exit === null
        ? { state: "running" }
        : { state: "exited", code: exit.code };
    } finally {
      clearTimeout(timer);
      this.processes.release(started.id);
    }
  }

  private commandOf(plan: LaunchPlan): string {
    if (plan.program === "open") {
      return this.options.openBin;
    }
    if (plan.program === "app") {
      return plan.args[0] ?? "";
    }
    return this.shell.agentEnvironment({}).SHELL ?? LAST_RESORT_SHELL;
  }

  private argsOf(plan: LaunchPlan): string[] {
    if (plan.program === "open") {
      return plan.args;
    }
    if (plan.program === "app") {
      return plan.args.slice(1);
    }
    return ["-c", ...plan.args];
  }
}
