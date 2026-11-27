export class WorktreeReadyEvent {
  public constructor(
    public readonly taskId: string,
    public readonly repoRoot: string,
    public readonly worktreePath: string,
  ) {}
}
