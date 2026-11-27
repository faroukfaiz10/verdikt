export const RELEASE_PORT = Symbol("RELEASE_PORT");

export interface PublishedRelease {
  version: string;
  url: string;
}

export interface ReleasePort {
  latest(): Promise<PublishedRelease | null>;
}
