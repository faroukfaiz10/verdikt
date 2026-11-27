import { z } from "zod";

import { ROLES, serverProcedure } from "./access.js";

export const memberSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.enum(ROLES),
});

export const accountSchema = z.object({
  member: memberSchema,
  organization: z.object({ id: z.string().optional(), name: z.string() }),
  server: z.object({ url: z.string() }),
  deviceId: z.string(),
});

export const accountContract = {
  me: serverProcedure
    .meta({ access: "member" })
    .route({ method: "GET", path: "/account" })
    .output(accountSchema),
};

export type Member = z.infer<typeof memberSchema>;

export type Account = z.infer<typeof accountSchema>;
