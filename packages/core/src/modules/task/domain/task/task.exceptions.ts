import { ExceptionBase } from "@repo/core/libs/exceptions/exception.base";
import { EXCEPTION_CODES } from "@repo/core/libs/exceptions/exception.codes";

export class TaskOffException extends ExceptionBase {
  public readonly code = EXCEPTION_CODES.TASK_OFF;
}
