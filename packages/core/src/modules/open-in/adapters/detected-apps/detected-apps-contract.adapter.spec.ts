import type { DetectedAppsPort } from "@repo/core/modules/open-in/adapters/detected-apps/detected-apps.port";
import { FakeDetectedAppsAdapter } from "@repo/core/modules/open-in/adapters/detected-apps/fake-detected-apps.adapter";
import { LaunchServicesDetectedAppsAdapter } from "@repo/core/modules/open-in/adapters/detected-apps/launch-services-detected-apps.adapter";
import { bootRealProcessService } from "@repo/core/test-utils/process-testing";
import { afterEach, describe, expect, it } from "vitest";

const FINDER = "com.apple.finder";
const TERMINAL = "com.apple.Terminal";
const INVENTED = "dev.verdikt.no-such-app";

type Created = { apps: DetectedAppsPort; close: () => Promise<void> };

type Adapter = {
  name: string;
  create: () => Promise<Created>;
  createFailing: () => Promise<Created>;
};

async function launchServices(stopped: boolean): Promise<Created> {
  const bed = await bootRealProcessService();
  if (stopped) {
    await bed.service.stopAll();
  }
  return {
    apps: new LaunchServicesDetectedAppsAdapter(bed.service, bed.logger),
    close: bed.close,
  };
}

function fake(present: readonly string[] | null): Promise<Created> {
  return Promise.resolve({
    apps: new FakeDetectedAppsAdapter(present),
    close: () => Promise.resolve(),
  });
}

const ADAPTERS: Adapter[] = [
  ...(process.platform === "darwin"
    ? [
        {
          name: "LaunchServicesDetectedAppsAdapter",
          create: () => launchServices(false),
          createFailing: () => launchServices(true),
        },
      ]
    : []),
  {
    name: "FakeDetectedAppsAdapter",
    create: () => fake([TERMINAL, FINDER]),
    createFailing: () => fake(null),
  },
];

describe.each(ADAPTERS)(
  "$name keeps the detected apps port's contract",
  ({ create, createFailing }) => {
    const opened: Created[] = [];

    async function open(made: Promise<Created>): Promise<DetectedAppsPort> {
      const created = await made;
      opened.push(created);
      return created.apps;
    }

    afterEach(async () => {
      await Promise.all(opened.splice(0).map((created) => created.close()));
    });

    it("finds Finder and Terminal, and not an app that does not exist", async () => {
      const apps = await open(create());

      await expect(apps.detect([FINDER, INVENTED, TERMINAL])).resolves.toEqual([
        FINDER,
        TERMINAL,
      ]);
    });

    it("answers an empty list when none of the apps is there", async () => {
      const apps = await open(create());

      await expect(apps.detect([INVENTED])).resolves.toEqual([]);
    });

    it("answers null when the detection fails", async () => {
      const apps = await open(createFailing());

      await expect(apps.detect([FINDER])).resolves.toBeNull();
    });
  },
);
