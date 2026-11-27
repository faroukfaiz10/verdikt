import { ExceptionBase } from "@repo/core/libs/exceptions/exception.base";
import {
  conversationChunkErrors,
  SERVER_ERROR_CODES,
} from "@repo/server-contract/errors";

export class ConversationHashMismatchException extends ExceptionBase {
  public readonly code = SERVER_ERROR_CODES.CONVERSATIONS_HASH_MISMATCH;

  public constructor() {
    super(
      conversationChunkErrors[SERVER_ERROR_CODES.CONVERSATIONS_HASH_MISMATCH]
        .message,
    );
  }
}

export class ConversationTooLargeException extends ExceptionBase {
  public readonly code = SERVER_ERROR_CODES.CONVERSATIONS_TOO_LARGE;

  public constructor() {
    super(
      conversationChunkErrors[SERVER_ERROR_CODES.CONVERSATIONS_TOO_LARGE]
        .message,
    );
  }
}

export class ConversationConflictException extends ExceptionBase {
  public readonly code = SERVER_ERROR_CODES.CONVERSATIONS_CONFLICT;

  public constructor() {
    super(
      conversationChunkErrors[SERVER_ERROR_CODES.CONVERSATIONS_CONFLICT]
        .message,
    );
  }
}

export class ConversationStoreFullException extends ExceptionBase {
  public readonly code = SERVER_ERROR_CODES.CONVERSATIONS_STORE_FULL;

  public constructor() {
    super(
      conversationChunkErrors[SERVER_ERROR_CODES.CONVERSATIONS_STORE_FULL]
        .message,
    );
  }
}
