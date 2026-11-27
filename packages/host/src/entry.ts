import { enableCompileCache } from "node:module";

import { HOST_ENV } from "@repo/host/host-protocol";

const compileCache = enableCompileCache(process.env[HOST_ENV.compileCacheDir]);

const { runHost } = await import("@repo/host/main");
runHost(compileCache);
