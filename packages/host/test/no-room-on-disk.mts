import { promises } from "node:fs";
import { syncBuiltinESMExports } from "node:module";

const { statfs } = promises;

Object.assign(promises, {
  statfs: async (...args: Parameters<typeof statfs>) => ({
    ...(await statfs(...args)),
    bavail: 0,
    bfree: 0,
  }),
});
syncBuiltinESMExports();
