import {
  OutlineList,
  type TableOfContents,
} from "~/features/reader/components/toc/outline-list";

export function OutlineColumn(contents: TableOfContents) {
  return (
    <div className="w-toc-column shrink-0 overflow-y-auto pt-13 pr-2 pb-10 pl-5">
      <OutlineList {...contents} />
    </div>
  );
}
