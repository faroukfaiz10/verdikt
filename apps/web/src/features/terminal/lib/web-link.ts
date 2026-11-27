export type WebLinkParts = {
  href: string;
  scheme: string;
  host: string;
  rest: string;
  lookalike: boolean;
};

const WEB_PROTOCOLS: ReadonlySet<string> = new Set(["http:", "https:"]);
const PUNYCODE_LABEL = /(?:^|\.)xn--/iu;

export function webLinkParts(written: string): WebLinkParts | undefined {
  const url = URL.parse(written);
  if (url === null || !WEB_PROTOCOLS.has(url.protocol)) {
    return undefined;
  }
  return {
    href: url.href,
    scheme: `${url.protocol}//`,
    host: url.host,
    rest: `${url.pathname === "/" ? "" : url.pathname}${url.search}${url.hash}`,
    lookalike: PUNYCODE_LABEL.test(url.hostname),
  };
}
