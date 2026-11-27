const TOKEN_IN_PATH = /\/(invite|reset)\/[^/?#\s]+/gi;

export class RequestPath {
  public static redact(text: string): string {
    return text.replace(TOKEN_IN_PATH, "/$1/[redacted]");
  }

  public static of(url: string | undefined): string | null {
    if (url === undefined) {
      return null;
    }
    return RequestPath.redact(url.split("?")[0] ?? url);
  }
}
