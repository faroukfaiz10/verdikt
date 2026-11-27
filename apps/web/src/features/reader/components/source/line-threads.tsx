import "~/features/reader/components/source/source-comments.css";

type HostProps = { onHost: (under: HTMLElement | null) => void };

function CommentHost({ onHost }: HostProps) {
  return (
    <div data-source-thread="" className="pl-19.5 font-sans text-foreground">
      <div
        data-comment-host=""
        data-find-skip=""
        ref={onHost}
        className="max-w-[516px]"
      />
    </div>
  );
}

export function LineThreads({ onHost }: HostProps) {
  return <CommentHost onHost={onHost} />;
}

export function SourceOutdated({
  onEnd,
}: {
  onEnd: (end: HTMLElement | null) => void;
}) {
  return <CommentHost onHost={onEnd} />;
}
