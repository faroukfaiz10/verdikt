import { CodeXml } from "lucide-react";

import { Button } from "~/components/ui/button";
import type { ColouredPart } from "~/features/reader/lib/engine/engine-protocol";
import { useDiagramFace } from "~/features/reader/stores/diagram-faces";

export function SourceToggle({
  part,
  size,
}: {
  part: ColouredPart;
  size: "xs" | "sm";
}) {
  const [face, setFace] = useDiagramFace(part);
  const pressed = face === "source";
  return (
    <Button
      variant="ghost-toggle"
      size={size}
      aria-pressed={pressed}
      onClick={() => {
        setFace(pressed ? "drawn" : "source");
      }}
    >
      <CodeXml aria-hidden="true" />
      Source
    </Button>
  );
}
