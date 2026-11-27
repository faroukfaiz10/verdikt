export interface ListReposRepoDto {
  id: string;
  name: string;
  firstName: string;
}

export interface ListReposResponseDto {
  repos: ListReposRepoDto[];
}
