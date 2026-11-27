import { Entity } from "@repo/core/libs/ddd/entity.base";

const ARCHIVE_STEPS = ["teardown", "documents", "removal"] as const;

export type ArchiveStep = (typeof ARCHIVE_STEPS)[number];

export function isArchiveStep(value: string): value is ArchiveStep {
  return ARCHIVE_STEPS.some((step) => step === value);
}

export interface ArchiveRunProps {
  repoRoot: string | null;
  step: ArchiveStep;
  failure: string | null;
}

export interface StartArchiveRunInput {
  taskId: string;
  repoRoot: string | null;
  at: Date;
}

export class ArchiveRunAggregate extends Entity<ArchiveRunProps> {
  public static start({
    taskId,
    repoRoot,
    at,
  }: StartArchiveRunInput): ArchiveRunAggregate {
    return new ArchiveRunAggregate({
      id: taskId,
      props: { repoRoot, step: "teardown", failure: null },
      createdAt: at,
      updatedAt: at,
    });
  }

  public get taskId(): string {
    return this.id;
  }

  public get repoRoot(): string | null {
    return this.props.repoRoot;
  }

  public get step(): ArchiveStep {
    return this.props.step;
  }

  public get failure(): string | null {
    return this.props.failure;
  }

  public reach(step: ArchiveStep, at: Date): void {
    this.props.step = step;
    this.touch(at);
  }

  public fail(failure: string, at: Date): void {
    this.props.failure = failure;
    this.touch(at);
  }
}
