import type { Logger } from "@repo/logging/logger";

export type OpenDialogResult = { canceled: boolean; filePaths: string[] };

export type FolderPickerOptions = {
  showOpenDialog: () => Promise<OpenDialogResult>;
  logger: Pick<Logger, "error">;
};

export class FolderPicker {
  private open = false;

  public constructor(private readonly options: FolderPickerOptions) {}

  public async pick(): Promise<string | null> {
    if (this.open) {
      return null;
    }
    this.open = true;
    try {
      const { canceled, filePaths } = await this.options.showOpenDialog();
      return canceled ? null : (filePaths[0] ?? null);
    } catch (error) {
      this.options.logger.error("the folder dialog failed", { err: error });
      return null;
    } finally {
      this.open = false;
    }
  }
}
