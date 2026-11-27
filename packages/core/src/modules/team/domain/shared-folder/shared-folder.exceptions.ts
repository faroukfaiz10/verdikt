import { ExceptionBase } from "@repo/core/libs/exceptions/exception.base";
import { EXCEPTION_CODES } from "@repo/core/libs/exceptions/exception.codes";

export class MemberTaskGoneException extends ExceptionBase {
  public readonly code = EXCEPTION_CODES.TEAM_MEMBER_TASK_GONE;
}
