import { lineRangeLabel, lineRangeOf } from "~/features/reader/lib/line-range";
import {
  opensIn,
  type ReaderLinks,
  type ResolvedPaths,
} from "~/features/reader/lib/reader-document";

type LinkTooltipProps = {
  anchor: Element;
  targets: ResolvedPaths;
  links: Pick<ReaderLinks, "editorName" | "rootLabel">;
};

export function LinkTooltip({ anchor, targets, links }: LinkTooltipProps) {
  const path = anchor.getAttribute("data-path") ?? "";
  const lines = lineRangeOf(anchor.getAttribute("data-lines") ?? "");
  const opens = opensIn(targets.get(path)?.target ?? "tab", links.editorName);
  return (
    <>
      <span className="font-mono text-detail break-all">
        {links.rootLabel === undefined ? path : `${links.rootLabel}/${path}`}
      </span>
      <span className="opacity-70">
        {lines === null ? opens : `${lineRangeLabel(lines)} · ${opens}`}
      </span>
    </>
  );
}
