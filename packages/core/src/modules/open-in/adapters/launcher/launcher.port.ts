import type {
  LaunchOutcome,
  LaunchPlan,
} from "@repo/core/modules/open-in/domain/open-in/open-in.types";

export const LAUNCHER_PORT = Symbol("LAUNCHER_PORT");

export interface LauncherPort {
  launch(plan: LaunchPlan): Promise<LaunchOutcome>;
}
