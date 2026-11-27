import { Inject, Injectable } from "@nestjs/common";
import {
  CLAUDE_CODE_PORT,
  type ClaudeCodePort,
} from "@repo/core/modules/claude-code/adapters/claude-code/claude-code.port";
import type { FoundInstallation } from "@repo/core/modules/claude-code/adapters/claude-code/claude-code.types";
import {
  CLAUDE_MODEL_LIST_STORE_PORT,
  type ClaudeModelListStorePort,
  type KeptModelList,
} from "@repo/core/modules/claude-code/adapters/claude-model-list-store/claude-model-list-store.port";
import { ClockService } from "@repo/core/modules/clock/clock.service";
import type { LoggerPort } from "@repo/core/modules/logging/adapters/logger/logger.port";
import { LoggingService } from "@repo/core/modules/logging/logging.service";

const PROBE_TIMEOUT_MS = 10_000;

const FRESH_FOR_MS = 60_000;

function keyOf({ path, version }: FoundInstallation): string {
  return `${path}\n${version}`;
}

@Injectable()
export class ModelReadingService {
  private kept: Promise<KeptModelList | null> | null = null;
  private readonly flights = new Map<string, Promise<KeptModelList | null>>();
  private readonly attemptedAt = new Map<string, number>();
  private readonly unsupported = new Set<string>();
  private readonly logger: LoggerPort;

  public constructor(
    @Inject(CLAUDE_CODE_PORT) private readonly port: ClaudeCodePort,
    @Inject(CLAUDE_MODEL_LIST_STORE_PORT)
    private readonly store: ClaudeModelListStorePort,
    private readonly clock: ClockService,
    logging: LoggingService,
  ) {
    this.logger = logging.child({ context: "claude-models" });
  }

  public last(): Promise<KeptModelList | null> {
    this.kept ??= this.store.read().catch(() => null);
    return this.kept;
  }

  public read(installation: FoundInstallation): Promise<KeptModelList | null> {
    const key = keyOf(installation);
    const flight =
      this.flights.get(key) ??
      this.probe(installation).finally(() => {
        this.flights.delete(key);
      });
    this.flights.set(key, flight);
    return flight;
  }

  private async probe(
    installation: FoundInstallation,
  ): Promise<KeptModelList | null> {
    const key = keyOf(installation);
    if (this.unsupported.has(key)) {
      return this.last();
    }
    const last = await this.last();
    if (this.isFresh(key) && last?.listing.own?.hooksOff !== true) {
      return last;
    }
    const answer = await this.port.listedModels(installation.path, {
      timeoutMs: PROBE_TIMEOUT_MS,
    });
    this.attemptedAt.set(key, this.clock.now().getTime());
    if (answer === "unsupported") {
      this.unsupported.add(key);
      this.kept = Promise.resolve(null);
      await this.saved(() => this.store.clear());
    } else if (answer !== null) {
      const list: KeptModelList = {
        readAt: this.clock.now(),
        claude: { path: installation.path, version: installation.version },
        listing: answer,
      };
      this.kept = Promise.resolve(list);
      await this.saved(() => this.store.write(list));
    }
    return this.last();
  }

  private isFresh(key: string): boolean {
    const attemptedAt = this.attemptedAt.get(key);
    return (
      attemptedAt !== undefined &&
      this.clock.now().getTime() - attemptedAt < FRESH_FOR_MS
    );
  }

  private async saved(step: () => Promise<void>): Promise<void> {
    try {
      await step();
    } catch (error) {
      this.logger.warn("the model list could not be kept", {
        file: "claude-models.json",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
}
