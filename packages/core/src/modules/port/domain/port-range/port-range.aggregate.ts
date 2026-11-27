import { Entity } from "@repo/core/libs/ddd/entity.base";

export const PORT_RANGE_SIZE = 10;

export interface PortRangeProps {
  base: number;
}

export interface ClaimPortRangeInput {
  taskId: string;
  base: number;
  at: Date;
}

export class PortRangeAggregate extends Entity<PortRangeProps> {
  public static claim({
    taskId,
    base,
    at,
  }: ClaimPortRangeInput): PortRangeAggregate {
    return new PortRangeAggregate({
      id: taskId,
      props: { base },
      createdAt: at,
      updatedAt: at,
    });
  }

  public get taskId(): string {
    return this.id;
  }

  public get base(): number {
    return this.props.base;
  }

  public get size(): number {
    return PORT_RANGE_SIZE;
  }
}
