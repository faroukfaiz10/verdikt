export const APP_SCHEME = "verdikt-app";
export const APP_HOST = "app";
export const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`;
export const DEFAULT_WEB_URL = "http://localhost:5173";

export type RendererSource =
  | { kind: "dev-server"; url: string; origin: string }
  | { kind: "bundle"; url: string; origin: string; root: string };

export type RendererSourceInput = {
  env: Record<string, string | undefined>;
  webDistRoot: string;
};

export function resolveRendererSource(
  input: RendererSourceInput,
): RendererSource {
  const devUrl = input.env.VERDIKT_WEB_URL;
  if (devUrl) {
    const url = new URL(devUrl);
    return { kind: "dev-server", url: url.href, origin: url.origin };
  }
  return {
    kind: "bundle",
    url: `${APP_ORIGIN}/`,
    origin: APP_ORIGIN,
    root: input.webDistRoot,
  };
}
