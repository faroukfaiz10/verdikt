export interface OpenFileResponseDto {
  outcome: "opened" | "not-found";
  name: string | null;
  shown: string | null;
}
