export const CHANGE_FEED_PORT = Symbol("CHANGE_FEED_PORT");

export const CHANGE_FEED_LIFECYCLE = Symbol("CHANGE_FEED_LIFECYCLE");

export interface ReachedChange {
  organizationId: string;
  seq: number;
}

export interface ChangeFeedPort {
  onReached(listener: (reached: ReachedChange) => void): void;
}

export interface ChangeFeedLifecycle {
  start(): Promise<void>;
  stop(): Promise<void>;
}
