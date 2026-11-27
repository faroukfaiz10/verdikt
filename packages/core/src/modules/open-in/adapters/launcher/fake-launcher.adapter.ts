import type { LauncherPort } from "@repo/core/modules/open-in/adapters/launcher/launcher.port";
import type {
  LaunchOutcome,
  LaunchPlan,
} from "@repo/core/modules/open-in/domain/open-in/open-in.types";

const EXITED_WELL: LaunchOutcome = { state: "exited", code: 0 };

function keyOf({
  program,
  args,
}: Pick<LaunchPlan, "program" | "args">): string {
  return [program, ...args].join("\0");
}

export class FakeLauncherAdapter implements LauncherPort {
  public readonly plans: LaunchPlan[] = [];
  private readonly outcomes = new Map<string, LaunchOutcome>();

  public answer(
    plan: Pick<LaunchPlan, "program" | "args">,
    outcome: LaunchOutcome,
  ): void {
    this.outcomes.set(keyOf(plan), outcome);
  }

  public launch(plan: LaunchPlan): Promise<LaunchOutcome> {
    this.plans.push(plan);
    return Promise.resolve(this.outcomes.get(keyOf(plan)) ?? EXITED_WELL);
  }
}
