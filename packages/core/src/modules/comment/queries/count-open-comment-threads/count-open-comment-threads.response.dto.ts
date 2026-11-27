export interface OpenCommentCountResponseDto {
  path: string;
  open: number;
}

export interface CountOpenCommentThreadsResponseDto {
  counts: OpenCommentCountResponseDto[];
}
