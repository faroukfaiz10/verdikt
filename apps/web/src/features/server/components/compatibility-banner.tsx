import { TriangleAlert } from "lucide-react";

import { Banner } from "~/components/ui/banner";
import {
  COMPATIBILITY_GUIDE_URL,
  RELEASES_URL,
  SERVER_UPDATE_GUIDE_URL,
} from "~/config/links";
import { messageOf } from "~/lib/messages";
import { openOutside } from "~/lib/open-outside";
import type { SharingPause } from "~/lib/sharing-pause";

type CompatibilityBannerProps = {
  pause: SharingPause;
  checking: boolean;
  onCheck: () => void;
};

export function CompatibilityBanner({
  pause,
  checking,
  onCheck,
}: CompatibilityBannerProps) {
  const appTooOld = pause.outdated === "app";
  const message = messageOf(
    appTooOld ? "SHARING.APP_TOO_OLD" : "SHARING.SERVER_TOO_OLD",
    {
      organisation: pause.organisation,
      version: pause.version,
      needed: pause.neededVersion,
    },
  );
  const url = appTooOld ? RELEASES_URL : SERVER_UPDATE_GUIDE_URL;
  return (
    <Banner
      tone="warning"
      fit="wrap"
      role="alert"
      icon={<TriangleAlert aria-hidden="true" className="text-warning" />}
      title={message.text}
      detail={message.detail}
      actions={[
        {
          label: message.action,
          external: true,
          onClick: () => {
            openOutside(url);
          },
        },
        {
          label: "Docs",
          external: true,
          onClick: () => {
            openOutside(COMPATIBILITY_GUIDE_URL);
          },
        },
        { label: "Check again", busy: checking, onClick: onCheck },
      ]}
    />
  );
}
