import type { CoreConfigService } from "@repo/core/modules/config/config.service";
import {
  APP_LINK_CHANNELS,
  type AppLinkChannel,
  AppLinkCodec,
} from "@repo/server-contract/app-link";

import type {
  LinkPageLinks,
  LinkPageOption,
} from "~/link-page/link-page.template";

const SHIPPED_CHANNELS: readonly AppLinkChannel[] = ["stable", "beta"];

const ALL_CHANNELS: readonly AppLinkChannel[] = [
  "stable",
  "beta",
  "test",
  "dev",
];

export class LinkPageChannels {
  public links(
    config: CoreConfigService,
    build: (codec: AppLinkCodec) => string,
  ): LinkPageLinks;
  public links(
    config: CoreConfigService,
    build: (codec: AppLinkCodec) => string | null,
  ): LinkPageLinks | null;
  public links(
    config: CoreConfigService,
    build: (codec: AppLinkCodec) => string | null,
  ): LinkPageLinks | null {
    const production = config.isProduction();
    const opened: AppLinkChannel = production
      ? "stable"
      : config.getReleaseChannel();
    const offered = production ? SHIPPED_CHANNELS : ALL_CHANNELS;
    const open = build(new AppLinkCodec(opened));
    const alternatives: LinkPageOption[] = [];
    for (const channel of offered.filter((other) => other !== opened)) {
      const href = build(new AppLinkCodec(channel));
      if (href === null) {
        return null;
      }
      alternatives.push({
        label: `Open in ${APP_LINK_CHANNELS[channel].productName}`,
        href,
      });
    }
    return open === null ? null : { open, alternatives };
  }
}
