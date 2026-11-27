import { Copy } from "lucide-react";

import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip";

const INSTALL_COMMAND = "curl -fsSL https://claude.ai/install.sh | bash";

type InstallCommandProps = { onCopied: () => void };

export function InstallCommand({ onCopied }: InstallCommandProps) {
  return (
    <Card tone="code" size="snippet">
      <div className="flex items-center gap-2 py-1.5 pr-1.5 pl-3">
        <code className="min-w-0 flex-1 truncate font-mono text-command text-code-foreground">
          {INSTALL_COMMAND}
        </code>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label="Copy install command"
              onClick={() => {
                navigator.clipboard
                  .writeText(INSTALL_COMMAND)
                  .then(onCopied, () => undefined);
              }}
            >
              <Copy aria-hidden="true" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Copy</TooltipContent>
        </Tooltip>
      </div>
    </Card>
  );
}
