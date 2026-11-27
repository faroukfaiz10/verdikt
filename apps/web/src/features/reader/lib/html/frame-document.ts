import {
  frameAgent,
  type RestorePoint,
} from "~/features/reader/lib/html/frame-agent";

const DOCTYPE = /^\uFEFF?\s*<!doctype[^>]*>/i;

export function withFrameAgent(
  html: string,
  restore: RestorePoint | null = null,
): string {
  const script = `<script>(${frameAgent.toString()})(${JSON.stringify(restore)})</script>`;
  const doctype = DOCTYPE.exec(html)?.[0] ?? "";
  return `${doctype}${script}${html.slice(doctype.length)}`;
}
