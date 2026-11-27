export interface SharedFolderResponseDto {
  taskId: string;
  memberTaskId: string;
  memberName: string;
}

export interface ListSharedFoldersResponseDto {
  folders: SharedFolderResponseDto[];
}
