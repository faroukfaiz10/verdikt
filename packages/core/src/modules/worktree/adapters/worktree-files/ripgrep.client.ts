const INSIDE_ASAR = /([/\\])app\.asar([/\\])/u;

export class RipgrepClient {
  private loaded: Promise<string> | null = null;

  public path(): Promise<string> {
    this.loaded ??= import("@vscode/ripgrep").then(
      ({ rgPath }) => this.outsideAsar(rgPath),
      (error: unknown) => {
        this.loaded = null;
        throw error;
      },
    );
    return this.loaded;
  }

  public outsideAsar(path: string): string {
    return path.replace(INSIDE_ASAR, "$1app.asar.unpacked$2");
  }
}
