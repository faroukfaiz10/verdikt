import { Inject, Injectable } from "@nestjs/common";
import { ClockService } from "@repo/core/modules/clock/clock.service";
import type { ReleaseChannel } from "@repo/core/modules/config/config.config";
import { CoreConfigService } from "@repo/core/modules/config/config.service";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import {
  type PublishedRelease,
  RELEASE_PORT,
  type ReleasePort,
} from "@repo/core/modules/release/adapters/release/release.port";

const CHECK_EVERY_MS = 24 * 60 * 60 * 1000;
export const CHECKED_CHANNEL = "stable";
export const RELEASE_CHANNEL = Symbol("RELEASE_CHANNEL");
const VERSION = /^v?(\d+)\.(\d+)\.(\d+)/;

interface Check {
  at: number;
  latest: Promise<PublishedRelease | null>;
}

function versionParts(version: string): number[] | null {
  const match = VERSION.exec(version);
  return match === null ? null : match.slice(1).map(Number);
}

function isNewer(candidate: string, current: string): boolean {
  const next = versionParts(candidate);
  const running = versionParts(current);
  if (next === null || running === null) {
    return false;
  }
  for (const [index, part] of next.entries()) {
    const runningPart = running[index] ?? 0;
    if (part !== runningPart) {
      return part > runningPart;
    }
  }
  return false;
}

@Injectable()
export class ReleaseService {
  #check: Check | null = null;

  public constructor(
    @Inject(RELEASE_PORT) private readonly releases: ReleasePort,
    @Inject(RELEASE_CHANNEL) private readonly channel: ReleaseChannel,
    private readonly config: CoreConfigService,
    private readonly clock: ClockService,
    private readonly logging: LoggingService,
  ) {}

  public async newer(): Promise<PublishedRelease | null> {
    if (this.channel !== CHECKED_CHANNEL) {
      return null;
    }
    const latest = await this.latest();
    return latest !== null &&
      isNewer(latest.version, this.config.getAppVersion())
      ? latest
      : null;
  }

  private latest(): Promise<PublishedRelease | null> {
    const now = this.clock.now().getTime();
    if (this.#check === null || now - this.#check.at >= CHECK_EVERY_MS) {
      this.#check = { at: now, latest: this.ask() };
    }
    return this.#check.latest;
  }

  private async ask(): Promise<PublishedRelease | null> {
    try {
      return await this.releases.latest();
    } catch (error) {
      this.logging.debug("could not read the latest release", {
        error: String(error),
      });
      return null;
    }
  }
}
