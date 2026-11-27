import { Badge } from "~/components/ui/badge";
import { Card } from "~/components/ui/card";

type LinkBoxProps = { url: string | null; error: string | null };

export function LinkBox({ url, error }: LinkBoxProps) {
  return (
    <Card tone="code" size="list" edge="ring">
      <div className="flex items-center gap-2 py-1.75 pr-1.75 pl-3.25">
        {error === null ? (
          <code
            aria-label="Link"
            aria-busy={url === null}
            className="min-w-0 flex-1 truncate font-mono text-code-line text-code-foreground"
          >
            {url ?? "…"}
          </code>
        ) : (
          <p
            role="alert"
            className="min-w-0 flex-1 text-field-error text-destructive"
          >
            {error}
          </p>
        )}
        <Badge variant="tag">Works once</Badge>
      </div>
    </Card>
  );
}
