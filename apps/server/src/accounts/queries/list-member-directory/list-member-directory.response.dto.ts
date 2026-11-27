interface DirectoryMemberResponseDto {
  id: string;
  name: string;
}

export interface ListMemberDirectoryResponseDto {
  members: DirectoryMemberResponseDto[];
}
