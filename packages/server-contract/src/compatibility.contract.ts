import { z } from "zod";

import { accessProcedure } from "./access.js";

export const compatibilitySchema = z.object({
  server: z.object({
    version: z.string(),
    protocol: z.number().int(),
  }),
  app: z.object({
    minProtocol: z.number().int(),
    minVersion: z.string(),
  }),
  features: z.array(z.string()),
});

export const compatibilityContract = {
  get: accessProcedure
    .meta({ access: "public" })
    .route({ method: "GET", path: "/compatibility" })
    .output(compatibilitySchema),
};

export type Compatibility = z.infer<typeof compatibilitySchema>;
