export interface ArchivedTask {
  id: string;
  title: string;
  repoName: string | null;
  sessionCount: number;
  documentCount: number | null;
  archivedAt: Date;
}

export interface ArchivedSession {
  id: string;
  title: string;
  taskId: string;
  taskTitle: string;
  repoName: string | null;
  archivedAt: Date;
}

export interface ListArchivedResponseDto {
  tasks: ArchivedTask[];
  sessions: ArchivedSession[];
}
