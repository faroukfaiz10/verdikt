export class SessionReplyEndedEvent {
  public constructor(
    public readonly taskId: string,
    public readonly sessionId: string,
    public readonly conversationId: string | null,
    public readonly conversationFile: string | null,
  ) {}
}
