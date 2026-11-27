import { TokenLine } from "~/features/reader/components/token-line";
import { useTokens } from "~/features/reader/hooks/use-tokens";
import type { ColouredPart } from "~/features/reader/lib/engine/engine-protocol";

type DiagramSourceProps = {
  code: string;
  part: ColouredPart;
  badLine: number | null;
};

const EMPTY_LINE = "​";

export function DiagramSource({ code, part, badLine }: DiagramSourceProps) {
  const tokens = useTokens({ ...part, language: "mermaid", code });

  return (
    <div data-diagram-source="">
      {code.split("\n").map((text, index) => (
        <div
          key={index}
          data-diagram-line=""
          data-bad={index + 1 === badLine ? "" : undefined}
        >
          <span aria-hidden="true" data-diagram-gutter="">
            {index + 1}
          </span>
          <span data-diagram-text="">
            {text === "" ? (
              EMPTY_LINE
            ) : (
              <TokenLine text={text} tokens={tokens} line={index} />
            )}
          </span>
        </div>
      ))}
    </div>
  );
}
