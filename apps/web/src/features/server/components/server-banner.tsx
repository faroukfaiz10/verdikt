import { CloudOff } from "lucide-react";

import { BannerPortal } from "~/components/app-shell/banner-slot";
import { Banner } from "~/components/ui/banner";
import { MESSAGES, messageOf } from "~/lib/messages";

type ServerBannerProps = {
  server: string;
  retrying: boolean;
  onRetry: () => void;
};

export function ServerBanner({ server, retrying, onRetry }: ServerBannerProps) {
  const message = messageOf("SERVER.UNREACHABLE", { server });
  return (
    <BannerPortal>
      <Banner
        tone="warning"
        role="status"
        icon={<CloudOff aria-hidden="true" className="text-warning" />}
        title={message.text}
        detail={MESSAGES["SERVER.UNREACHABLE"].detail}
        actions={[
          {
            label: MESSAGES["SERVER.UNREACHABLE"].action,
            onClick: onRetry,
            disabled: retrying,
          },
        ]}
      />
    </BannerPortal>
  );
}
