import { ExceptionBase } from "@repo/core/libs/exceptions/exception.base";
import { EXCEPTION_CODES } from "@repo/core/libs/exceptions/exception.codes";

export class SessionOffException extends ExceptionBase {
  public readonly code = EXCEPTION_CODES.SESSION_OFF;
}

export class SessionAlreadyRunningException extends ExceptionBase {
  public readonly code = EXCEPTION_CODES.SESSION_ALREADY_RUNNING;
}

export class SessionConversationNotFoundException extends ExceptionBase {
  public readonly code = EXCEPTION_CODES.SESSION_CONVERSATION_NOT_FOUND;
}

export class SessionWaitingForInputException extends ExceptionBase {
  public readonly code = EXCEPTION_CODES.SESSION_WAITING_FOR_INPUT;
}

export class SessionPasteNotReadyException extends ExceptionBase {
  public readonly code = EXCEPTION_CODES.SESSION_PASTE_NOT_READY;
}

export class SessionPasteTooLongException extends ExceptionBase {
  public readonly code = EXCEPTION_CODES.SESSION_PASTE_TOO_LONG;
}

export class SessionTaskArchivedException extends ExceptionBase {
  public readonly code = EXCEPTION_CODES.SESSION_TASK_ARCHIVED;
}
