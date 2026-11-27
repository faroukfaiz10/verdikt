import { Inject, Injectable } from "@nestjs/common";
import { ClockService } from "@repo/core/modules/clock/clock.service";
import type { LoggerPort } from "@repo/core/modules/logging/adapters/logger/logger.port";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import type {
  SettledStatusReport,
  StatusReportState,
} from "@repo/core/modules/session/domain/session/session.types";
import { SessionEventLogService } from "@repo/core/modules/session/services/session-event-log/session-event-log.service";
import {
  STATUS_REPORT_TIMINGS,
  type StatusReportTimings,
} from "@repo/core/modules/session/services/session-status-report/session-status-report.config";
import { SessionStatusService } from "@repo/core/modules/session/services/session-status/session-status.service";
import {
  type QueuedSession,
  SessionWriteService,
} from "@repo/core/modules/session/services/session-write/session-write.service";

const STATUS_REPORT_EVENT = "StatusReport";

@Injectable()
export class SessionStatusReportService {
  private readonly logger: LoggerPort;
  private readonly waiting = new Map<string, NodeJS.Timeout>();
  private stopped = false;

  public constructor(
    private readonly status: SessionStatusService,
    private readonly writer: SessionWriteService,
    private readonly log: SessionEventLogService,
    private readonly clock: ClockService,
    @Inject(STATUS_REPORT_TIMINGS)
    private readonly timings: StatusReportTimings,
    logging: LoggingService,
  ) {
    this.logger = logging.child({ context: "session-status-report" });
  }

  public reported(sessionId: string, state: StatusReportState): void {
    this.forget(sessionId);
    if (this.stopped || state === "working" || state === "blocked") {
      return;
    }
    const timer = setTimeout(
      () => {
        this.waiting.delete(sessionId);
        this.settle(sessionId, state);
      },
      state === "idle" ? this.timings.interruptedMs : this.timings.repliedMs,
    );
    timer.unref();
    this.waiting.set(sessionId, timer);
  }

  public forget(sessionId: string): void {
    const timer = this.waiting.get(sessionId);
    if (timer !== undefined) {
      clearTimeout(timer);
      this.waiting.delete(sessionId);
    }
  }

  public stop(): void {
    this.stopped = true;
    for (const timer of this.waiting.values()) {
      clearTimeout(timer);
    }
    this.waiting.clear();
  }

  private settle(sessionId: string, state: SettledStatusReport): void {
    this.writer
      .run(sessionId, (queued) => this.apply(queued, state))
      .catch((error: unknown) => {
        this.logger.error("a status report could not be applied", {
          sessionId,
          state,
          err: error,
        });
      });
  }

  private async apply(
    queued: QueuedSession,
    state: SettledStatusReport,
  ): Promise<void> {
    if (this.stopped) {
      return;
    }
    const before = await this.status.current(queued);
    const status = await this.status.settled(queued, state);
    if (status === before) {
      return;
    }
    this.logger.info("a status report ended a reply no hook report ended", {
      sessionId: queued.sessionId,
      state,
      status,
    });
    this.log.record({
      sessionId: queued.sessionId,
      conversationId: null,
      n: 0,
      event: STATUS_REPORT_EVENT,
      status,
      body: { state },
      bytes: null,
      at: this.clock.now(),
    });
  }
}
