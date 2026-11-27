import { ExceptionBase } from "@repo/core/libs/exceptions/exception.base";
import { EXCEPTION_CODES } from "@repo/core/libs/exceptions/exception.codes";

export class PortNoneFreeException extends ExceptionBase {
  public readonly code = EXCEPTION_CODES.PORT_NONE_FREE;
}
