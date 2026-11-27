import { ExceptionBase } from "@repo/core/libs/exceptions/exception.base";
import { SERVER_ERROR_CODES, syncErrors } from "@repo/server-contract/errors";

export class MutationOutOfOrderException extends ExceptionBase {
  public readonly code = SERVER_ERROR_CODES.SYNC_MUTATION_OUT_OF_ORDER;

  public override readonly isMetadataPublic = true;

  public constructor(lastMutationId: number) {
    super(syncErrors[SERVER_ERROR_CODES.SYNC_MUTATION_OUT_OF_ORDER].message, {
      metadata: { lastMutationId },
    });
  }
}

export class ClientNotYoursException extends ExceptionBase {
  public readonly code = SERVER_ERROR_CODES.SYNC_CLIENT_NOT_YOURS;

  public constructor() {
    super(syncErrors[SERVER_ERROR_CODES.SYNC_CLIENT_NOT_YOURS].message);
  }
}
