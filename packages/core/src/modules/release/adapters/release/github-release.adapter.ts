import type {
  PublishedRelease,
  ReleasePort,
} from "@repo/core/modules/release/adapters/release/release.port";
import { z } from "zod";

const NOT_FOUND = 404;
const DOWNLOAD_SUFFIXES: Readonly<
  Record<"darwin" | "linux", readonly string[]>
> = {
  darwin: ["-arm64.dmg", "-x64.dmg"],
  linux: ["-arm64.deb", "-x64.deb"],
};
const TAG_PREFIX = /^v/;

const latestReleaseSchema = z.object({
  tag_name: z.string(),
  html_url: z.url(),
  assets: z.array(z.object({ name: z.string() })),
});

export interface GithubReleaseAdapterOptions {
  url: string;
  timeoutMs: number;
  fetch?: typeof fetch;
  platform?: NodeJS.Platform;
}

export class GithubReleaseAdapter implements ReleasePort {
  readonly #fetch: typeof fetch;

  public constructor(private readonly options: GithubReleaseAdapterOptions) {
    this.#fetch = options.fetch ?? fetch;
  }

  public async latest(): Promise<PublishedRelease | null> {
    const response = await this.#fetch(this.options.url, {
      headers: { accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(this.options.timeoutMs),
    });
    if (response.status === NOT_FOUND) {
      return null;
    }
    if (!response.ok) {
      throw new Error(`the releases API answered ${String(response.status)}`);
    }
    const release = latestReleaseSchema.parse(await response.json());
    const downloads =
      (this.options.platform ?? process.platform) === "linux"
        ? DOWNLOAD_SUFFIXES.linux
        : DOWNLOAD_SUFFIXES.darwin;
    const uploaded = downloads.every((suffix) =>
      release.assets.some(({ name }) => name.endsWith(suffix)),
    );
    if (!uploaded) {
      return null;
    }
    return {
      version: release.tag_name.replace(TAG_PREFIX, ""),
      url: release.html_url,
    };
  }
}
