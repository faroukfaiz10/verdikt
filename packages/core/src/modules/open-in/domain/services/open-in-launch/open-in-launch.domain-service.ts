import { Injectable } from "@nestjs/common";
import { FINDER_ID } from "@repo/core/modules/open-in/domain/open-in/open-in.catalog";
import {
  OpenInAppMissingException,
  OpenInCommandFailedException,
} from "@repo/core/modules/open-in/domain/open-in/open-in.exceptions";
import type {
  LaunchOutcome,
  LaunchPlan,
  LaunchTarget,
} from "@repo/core/modules/open-in/domain/open-in/open-in.types";

const PLACEHOLDER = "{path}";
const PATH_VARIABLE = "VERDIKT_OPEN_PATH";
const COMMAND_NOT_FOUND = 127;

type Quoting = "none" | "double" | "single";

const PATH_READ: Readonly<Record<Quoting, string>> = {
  none: `"$${PATH_VARIABLE}"`,
  double: `$${PATH_VARIABLE}`,
  single: `'"$${PATH_VARIABLE}"'`,
};

@Injectable()
export class OpenInLaunchDomainService {
  public plan({
    target,
    path,
    worktree,
  }: {
    target: LaunchTarget;
    path: string;
    worktree: string;
  }): LaunchPlan {
    if (target.kind === "command") {
      return {
        itemId: target.id,
        program: "shell",
        args: [this.shellText(target.command)],
        cwd: worktree,
        env: { [PATH_VARIABLE]: path },
      };
    }
    return {
      itemId: target.id,
      program: "open",
      args: target.kind === "finder" ? [path] : ["-b", target.bundleId, path],
      cwd: "/",
      env: {},
    };
  }

  public revealPlan(path: string): LaunchPlan {
    return {
      itemId: FINDER_ID,
      program: "open",
      args: ["-R", path],
      cwd: "/",
      env: {},
    };
  }

  public shown(target: LaunchTarget, shownPath: string): string {
    return target.kind === "command"
      ? target.command.replaceAll(PLACEHOLDER, shownPath)
      : shownPath;
  }

  public settle(target: LaunchTarget, outcome: LaunchOutcome): void {
    if (
      outcome.state === "running" ||
      (outcome.state === "exited" && outcome.code === 0)
    ) {
      return;
    }
    if (
      outcome.state === "missing" ||
      target.kind !== "command" ||
      outcome.code === COMMAND_NOT_FOUND
    ) {
      throw new OpenInAppMissingException(
        `${target.name} could not be opened`,
        { metadata: { itemId: target.id, outcome } },
      );
    }
    throw new OpenInCommandFailedException(`${target.name} exited in error`, {
      metadata: { itemId: target.id, code: outcome.code },
    });
  }

  private shellText(command: string): string {
    let text = "";
    let quoting: Quoting = "none";
    let index = 0;
    while (index < command.length) {
      if (command.startsWith(PLACEHOLDER, index)) {
        text += PATH_READ[quoting];
        index += PLACEHOLDER.length;
        continue;
      }
      const char = command.charAt(index);
      if (char === "\\" && quoting !== "single") {
        text += command.slice(index, index + 2);
        index += 2;
        continue;
      }
      quoting = this.nextQuoting(quoting, char);
      text += char;
      index += 1;
    }
    return text;
  }

  private nextQuoting(quoting: Quoting, char: string): Quoting {
    if (quoting === "none" && char === '"') {
      return "double";
    }
    if (quoting === "none" && char === "'") {
      return "single";
    }
    if (
      (quoting === "double" && char === '"') ||
      (quoting === "single" && char === "'")
    ) {
      return "none";
    }
    return quoting;
  }
}
