export interface ExceptionOptions {
  cause?: Error;
  metadata?: Record<string, unknown>;
}

interface ExceptionJson {
  code: string;
  message: string;
  stack: string | null;
  cause: string | null;
  metadata: Record<string, unknown> | null;
}

export abstract class ExceptionBase extends Error {
  public abstract readonly code: string;

  public override readonly cause?: Error;

  public readonly metadata: Record<string, unknown> | null;

  public readonly isMetadataPublic: boolean = false;

  public constructor(message: string, options: ExceptionOptions = {}) {
    super(message);
    if (options.cause !== undefined) {
      this.cause = options.cause;
    }
    this.metadata = options.metadata ?? null;
  }

  public toJSON(): ExceptionJson {
    return {
      code: this.code,
      message: this.message,
      stack: this.stack ?? null,
      cause: this.cause === undefined ? null : JSON.stringify(this.cause),
      metadata: this.metadata,
    };
  }
}
