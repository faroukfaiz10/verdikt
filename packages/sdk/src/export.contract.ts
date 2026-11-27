import { oc } from "@orpc/contract";
import { z } from "zod";

export const exportedSchema = z.strictObject({
  name: z.string(),
  shownPath: z.string(),
});

export const revealExportInputSchema = z.strictObject({
  name: z.string().regex(/^verdikt-export-\d{4}-\d{2}-\d{2}(-\d+)?\.zip$/u),
});

export const exportDoneSchema = z.null();

export const exportContract = {
  run: oc.output(exportedSchema),
  reveal: oc.input(revealExportInputSchema).output(exportDoneSchema),
};

export type Exported = z.infer<typeof exportedSchema>;
export type RevealExportInput = z.infer<typeof revealExportInputSchema>;
export type ExportDone = z.infer<typeof exportDoneSchema>;
