import { isBlank } from "@repo/core/libs/ddd/is-blank";
import {
  ArgumentInvalidException,
  ArgumentNotProvidedException,
  ArgumentOutOfRangeException,
} from "@repo/core/libs/exceptions/exception";

export type AggregateID = string;

export interface CreateEntityProps<T> {
  id: AggregateID;
  props: T;
  createdAt: Date;
  updatedAt: Date;
}

const MAX_PROPS = 50;

function assertUsableProps(props: unknown): void {
  if (isBlank(props)) {
    throw new ArgumentNotProvidedException("An entity needs non-empty props");
  }
  if (typeof props !== "object" || props === null) {
    throw new ArgumentInvalidException("Entity props must be an object");
  }
  const count = Object.keys(props).length;
  if (count > MAX_PROPS) {
    throw new ArgumentOutOfRangeException(
      `An entity holds at most ${MAX_PROPS} props, got ${count}`,
    );
  }
}

export abstract class Entity<EntityProps extends object> {
  protected readonly props: EntityProps;

  private readonly identity: AggregateID;

  private readonly creation: Date;

  private lastChange: Date;

  public constructor(input: CreateEntityProps<EntityProps>) {
    assertUsableProps(input.props);
    this.identity = input.id;
    this.creation = input.createdAt;
    this.lastChange = input.updatedAt;
    this.props = input.props;
  }

  public get id(): AggregateID {
    return this.identity;
  }

  public get createdAt(): Date {
    return this.creation;
  }

  public get updatedAt(): Date {
    return this.lastChange;
  }

  protected touch(at: Date): void {
    this.lastChange = at;
  }

  public equals(other?: unknown): boolean {
    if (!(other instanceof Entity)) {
      return false;
    }
    if (other === this) {
      return true;
    }
    return this.identity !== "" && this.identity === other.identity;
  }
}
