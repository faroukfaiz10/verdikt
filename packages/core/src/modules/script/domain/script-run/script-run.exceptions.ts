import { ExceptionBase } from "@repo/core/libs/exceptions/exception.base";
import { EXCEPTION_CODES } from "@repo/core/libs/exceptions/exception.codes";

export class ScriptWorktreeNotReadyException extends ExceptionBase {
  public readonly code = EXCEPTION_CODES.SCRIPT_WORKTREE_NOT_READY;
}

export class ScriptLaunchNotPassedException extends ExceptionBase {
  public readonly code = EXCEPTION_CODES.SCRIPT_LAUNCH_NOT_PASSED;
}
