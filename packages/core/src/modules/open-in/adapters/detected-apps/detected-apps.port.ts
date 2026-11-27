export const DETECTED_APPS_PORT = Symbol("DETECTED_APPS_PORT");

export interface DetectedAppsPort {
  detect(bundleIds: readonly string[]): Promise<readonly string[] | null>;
}
