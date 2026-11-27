import type { SyncOutbox, SyncWriter } from "@repo/core/libs/sync/sync-outbox";
import { PreferenceService } from "@repo/core/modules/preference/preference.service";
import { TaskService } from "@repo/core/modules/task/task.service";
import {
  bootDocuments,
  type DocumentBed,
  documentTaskId,
} from "@repo/core/test-utils/document-testing";

export interface SyncOutboxBed {
  outbox: SyncOutbox;
  attach: (writer: SyncWriter) => Promise<void>;
  write: (index: number) => Promise<string>;
  close: () => Promise<void>;
}

export interface SyncOutboxImplementation {
  name: string;
  queues: boolean;
  uploads: boolean;
  restamps: boolean;
  boot: () => Promise<SyncOutboxBed>;
}

type Writer = (bed: DocumentBed, index: number) => Promise<string>;

function outboxOf(bed: DocumentBed, name: string): SyncOutbox {
  const outbox = [...bed.module.get(TaskService).syncOutboxes()].find(
    (candidate) => candidate.name === name,
  );
  if (outbox === undefined) {
    throw new Error(`no outbox sends ${name}`);
  }
  return outbox;
}

async function bootWith(name: string, write: Writer): Promise<SyncOutboxBed> {
  const bed = await bootDocuments();
  return {
    outbox: outboxOf(bed, name),
    attach: (writer) =>
      bed.module.get(PreferenceService).attachOrganisation(writer),
    write: (index) => write(bed, index),
    close: () => bed.module.close(),
  };
}

async function writeTask(bed: DocumentBed, index: number): Promise<string> {
  await bed.createTask({ index, title: `Task ${String(index)}` });
  return documentTaskId(index);
}

export const SYNC_OUTBOX_IMPLEMENTATIONS: SyncOutboxImplementation[] = [
  {
    name: "the task outbox",
    queues: true,
    uploads: true,
    restamps: true,
    boot: () => bootWith("task.save", writeTask),
  },
];
