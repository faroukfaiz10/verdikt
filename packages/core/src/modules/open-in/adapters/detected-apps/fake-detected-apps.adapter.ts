import type { DetectedAppsPort } from "@repo/core/modules/open-in/adapters/detected-apps/detected-apps.port";

export const FAKE_DETECTED_APPS: readonly string[] = [
  "com.apple.finder",
  "com.apple.Terminal",
];

export class FakeDetectedAppsAdapter implements DetectedAppsPort {
  public constructor(
    private readonly present: readonly string[] | null = FAKE_DETECTED_APPS,
  ) {}

  public detect(
    bundleIds: readonly string[],
  ): Promise<readonly string[] | null> {
    const { present } = this;
    return Promise.resolve(
      present === null
        ? null
        : bundleIds.filter((bundleId) => present.includes(bundleId)),
    );
  }
}
