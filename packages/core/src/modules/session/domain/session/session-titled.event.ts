export class SessionTitledEvent {
  public constructor(
    public readonly taskId: string,
    public readonly sessionId: string,
    public readonly from: string,
    public readonly to: string,
  ) {}
}
