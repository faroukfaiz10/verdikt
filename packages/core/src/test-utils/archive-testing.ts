import type { INestApplicationContext } from "@nestjs/common";
import {
  SESSION_REPOSITORY,
  type SessionRepositoryPort,
} from "@repo/core/modules/session/database/session/session.repository.port";
import {
  TASK_REPOSITORY,
  type TaskRepositoryPort,
} from "@repo/core/modules/task/database/task/task.repository.port";

export interface TaskArchiving {
  taskId: string;
  at: Date;
}

export interface SessionArchiving {
  sessionId: string;
  at: Date;
}

export async function archiveTask(
  app: INestApplicationContext,
  { taskId, at }: TaskArchiving,
): Promise<void> {
  const tasks = app.get<symbol, TaskRepositoryPort>(TASK_REPOSITORY);
  const task = await tasks.getById(taskId);
  if (task === null) throw new Error(`no task ${taskId} to archive`);
  task.archive({ documents: null }, at);
  await tasks.save(task);
}

export async function deleteTask(
  app: INestApplicationContext,
  { taskId, at }: TaskArchiving,
): Promise<void> {
  const tasks = app.get<symbol, TaskRepositoryPort>(TASK_REPOSITORY);
  const task = await tasks.getById(taskId);
  if (task === null) throw new Error(`no task ${taskId} to delete`);
  task.delete(at);
  await tasks.delete(task);
}

export async function archiveSession(
  app: INestApplicationContext,
  { sessionId, at }: SessionArchiving,
): Promise<void> {
  const sessions = app.get<symbol, SessionRepositoryPort>(SESSION_REPOSITORY);
  const session = await sessions.getById(sessionId);
  if (session === null) throw new Error(`no session ${sessionId} to archive`);
  session.archive(at);
  await sessions.save(session);
}
