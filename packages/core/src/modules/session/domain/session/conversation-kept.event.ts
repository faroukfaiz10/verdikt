export class ConversationKeptEvent {
  public constructor(
    public readonly taskId: string,
    public readonly sessionId: string,
    public readonly conversationId: string,
    public readonly conversationFile: string,
  ) {}
}
