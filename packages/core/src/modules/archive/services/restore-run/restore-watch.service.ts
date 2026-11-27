import { Injectable } from "@nestjs/common";
import { VersionedStream } from "@repo/core/libs/async/versioned-stream";
import type {
  RestoreRunResponseDto,
  RestoreRunSnapshotResponseDto,
} from "@repo/core/modules/archive/queries/get-restore-run/get-restore-run.response.dto";

export interface WatchRestoreInput {
  taskId: string;
  after: number;
}

export interface WatchRestoreOptions {
  signal?: AbortSignal | undefined;
}

function sameRun(
  shown: RestoreRunResponseDto | null,
  run: RestoreRunResponseDto | null,
): boolean {
  return JSON.stringify(shown) === JSON.stringify(run);
}

@Injectable()
export class RestoreWatchService {
  private readonly streams = new Map<
    string,
    VersionedStream<RestoreRunResponseDto | null>
  >();

  public publish(taskId: string, run: RestoreRunResponseDto | null): void {
    this.streamOf(taskId).publish(run);
  }

  public snapshot(taskId: string): RestoreRunSnapshotResponseDto | null {
    const latest = this.streams.get(taskId)?.latest ?? null;
    return latest === null ? null : { run: latest.value, next: latest.next };
  }

  public async *watch(
    { taskId, after }: WatchRestoreInput,
    { signal }: WatchRestoreOptions,
  ): AsyncGenerator<RestoreRunSnapshotResponseDto> {
    for await (const change of this.streamOf(taskId).changes({
      after,
      signal,
    })) {
      yield { run: change.value, next: change.next };
    }
  }

  private streamOf(
    taskId: string,
  ): VersionedStream<RestoreRunResponseDto | null> {
    const known = this.streams.get(taskId);
    if (known !== undefined) {
      return known;
    }
    const stream = new VersionedStream<RestoreRunResponseDto | null>({
      same: sameRun,
    });
    this.streams.set(taskId, stream);
    return stream;
  }
}
