export class SessionFileWrittenEvent {
  public constructor(
    public readonly taskId: string,
    public readonly sessionId: string,
    public readonly path: string,
  ) {}
}
