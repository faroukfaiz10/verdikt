import "~/features/reader/components/markdown/markdown.css";
import { Fragment } from "react";

import {
  type LineToken,
  lineTokens,
} from "~/features/reader/lib/highlight/line-tokens";

type TokenLineProps = {
  text: string;
  tokens: Uint32Array | null;
  line: number;
};

type Piece = { text: string; token: LineToken | null };

function piecesOf(text: string, runs: readonly LineToken[]): Piece[] {
  const pieces: Piece[] = [];
  let at = 0;
  for (const token of runs) {
    if (token.start > at) {
      pieces.push({ text: text.slice(at, token.start), token: null });
    }
    pieces.push({ text: text.slice(token.start, token.end), token });
    at = Math.max(at, token.end);
  }
  if (at < text.length) pieces.push({ text: text.slice(at), token: null });
  return pieces;
}

export function TokenLine({ text, tokens, line }: TokenLineProps) {
  if (tokens === null) return text;
  return piecesOf(text, lineTokens(tokens, line)).map((piece, index) =>
    piece.token === null ? (
      piece.text
    ) : (
      <span key={index} data-ink={piece.token.ink}>
        {piece.text}
      </span>
    ),
  );
}

export function TokenLines({
  code,
  tokens,
}: {
  code: string;
  tokens: Uint32Array | null;
}) {
  if (tokens === null) return <>{code}</>;
  const lines = code.split("\n");
  return (
    <>
      {lines.map((text, index) => (
        <Fragment key={index}>
          <TokenLine text={text} tokens={tokens} line={index} />
          {index < lines.length - 1 ? "\n" : null}
        </Fragment>
      ))}
    </>
  );
}
