import { z } from "zod";

import { serverProcedure } from "./access.js";
import { memberSchema } from "./account.contract.js";
import { SERVER_ERROR_CODES, memberErrors } from "./errors.js";

export const memberIdSchema = z.object({
  memberId: z.string().min(1).max(64),
});

export const memberTargetErrors = {
  [SERVER_ERROR_CODES.MEMBER_NOT_FOUND]:
    memberErrors[SERVER_ERROR_CODES.MEMBER_NOT_FOUND],
  [SERVER_ERROR_CODES.MEMBER_PROTECTED]:
    memberErrors[SERVER_ERROR_CODES.MEMBER_PROTECTED],
} as const;

export const listedMemberSchema = memberSchema.extend({
  joinedAt: z.iso.datetime(),
  deviceCount: z.number().int().min(0),
});

export const membersSchema = z.object({
  members: z.array(listedMemberSchema),
});

export const directoryMemberSchema = memberSchema.pick({
  id: true,
  name: true,
});

export const memberDirectorySchema = z.object({
  members: z.array(directoryMemberSchema),
});

export const devicesSignedOutSchema = z.object({
  devicesSignedOut: z.number().int().min(0),
});

export const membersContract = {
  list: serverProcedure
    .meta({ access: { permission: "member:list" } })
    .route({ method: "GET", path: "/members" })
    .output(membersSchema),
  directory: serverProcedure
    .meta({ access: "member" })
    .route({ method: "GET", path: "/members/directory" })
    .output(memberDirectorySchema),
  remove: serverProcedure
    .meta({ access: { permission: "member:remove" } })
    .route({ method: "POST", path: "/members/remove" })
    .errors(memberTargetErrors)
    .input(memberIdSchema)
    .output(devicesSignedOutSchema),
  resetPassword: serverProcedure
    .meta({ access: { permission: "member:reset" } })
    .route({ method: "POST", path: "/members/reset-password" })
    .errors(memberTargetErrors)
    .input(memberIdSchema)
    .output(devicesSignedOutSchema),
};

export type ListedMember = z.infer<typeof listedMemberSchema>;

export type Members = z.infer<typeof membersSchema>;

export type DirectoryMember = z.infer<typeof directoryMemberSchema>;

export type MemberDirectory = z.infer<typeof memberDirectorySchema>;

export type DevicesSignedOut = z.infer<typeof devicesSignedOutSchema>;
