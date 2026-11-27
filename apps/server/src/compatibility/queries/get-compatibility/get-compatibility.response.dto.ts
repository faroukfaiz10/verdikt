export interface GetCompatibilityResponseDto {
  serverVersion: string;
  protocol: number;
  minAppProtocol: number;
  minAppVersion: string;
  features: string[];
}
