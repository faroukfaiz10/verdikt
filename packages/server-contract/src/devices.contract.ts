import { z } from "zod";

import { serverProcedure } from "./access.js";
import { deviceErrors } from "./errors.js";

export const deviceSchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  appVersion: z.string().nullable(),
  signedInAt: z.iso.datetime(),
  lastActiveAt: z.iso.datetime(),
  current: z.boolean(),
});

export const devicesSchema = z.object({
  devices: z.array(deviceSchema),
});

export const devicesContract = {
  list: serverProcedure
    .meta({ access: "member" })
    .route({ method: "GET", path: "/devices" })
    .output(devicesSchema),
  signOut: serverProcedure
    .meta({ access: "member" })
    .route({ method: "POST", path: "/devices/sign-out" })
    .errors(deviceErrors)
    .input(z.object({ deviceId: z.string().min(1).max(64) }))
    .output(z.object({})),
};

export type Device = z.infer<typeof deviceSchema>;

export type Devices = z.infer<typeof devicesSchema>;
