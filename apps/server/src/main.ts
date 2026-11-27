import "reflect-metadata";
import { CoreConfigService } from "@repo/core/modules/config/config.service";

import { createApp } from "~/app.factory";
import { StartupService } from "~/startup/startup.service";

async function bootstrap(): Promise<void> {
  const app = await createApp();
  const config = app.get(CoreConfigService);

  await app.listen(config.getPort(), "0.0.0.0");

  try {
    await app.get(StartupService).run();
  } catch {
    process.exit(1);
  }
}

void bootstrap();
