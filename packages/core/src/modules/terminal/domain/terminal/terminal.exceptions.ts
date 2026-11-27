import { ExceptionBase } from "@repo/core/libs/exceptions/exception.base";
import { EXCEPTION_CODES } from "@repo/core/libs/exceptions/exception.codes";

export class TerminalGoneException extends ExceptionBase {
  public readonly code = EXCEPTION_CODES.TERMINAL_GONE;
}

export class TerminalLimitReachedException extends ExceptionBase {
  public readonly code = EXCEPTION_CODES.TERMINAL_LIMIT_REACHED;
}
