const channels = require("./channels.json");

const testBuild = process.env.VERDIKT_TEST_BUILD === "1";
const channelName =
  process.env.VERDIKT_CHANNEL ?? (testBuild ? "test" : "stable");
const channel = new Map(Object.entries(channels)).get(channelName);
if (channel === undefined) {
  throw new Error(
    `unknown VERDIKT_CHANNEL "${channelName}", expected one of: ${Object.keys(channels).join(", ")}`,
  );
}
if (channelName === "test" && !testBuild) {
  throw new Error(
    "the test channel needs VERDIKT_TEST_BUILD=1: a distributable build is never of this channel",
  );
}
const updateUrl = process.env.VERDIKT_UPDATE_URL;
const arch = process.env.VERDIKT_TARGET_ARCH ?? process.arch;
const notarize = Boolean(
  process.env.APPLE_TEAM_ID &&
  (process.env.APPLE_API_KEY || process.env.APPLE_ID),
);

module.exports = {
  appId: channel.appId,
  productName: channel.productName,
  extraMetadata: { productName: channel.productName },
  protocols: [{ name: channel.productName, schemes: [channel.scheme] }],
  copyright: "Copyright © Verdikt contributors",
  directories: {
    output: channelName === "stable" ? "release" : `release/${channelName}`,
    buildResources: "build",
  },
  files: [
    "package.json",
    "dist/**/*",
    "!dist/**/*.map",
    "!dist/THIRD_PARTY_NOTICES.txt",
    ...(testBuild ? [] : ["!dist/host/test-agents.mjs"]),
  ],
  extraResources: [
    { from: "dist/THIRD_PARTY_NOTICES.txt", to: "THIRD_PARTY_NOTICES.txt" },
  ],
  asar: true,
  asarUnpack: ["dist/host/node_modules/**"],
  npmRebuild: false,
  nodeGypRebuild: false,
  buildDependenciesFromSource: false,
  electronLanguages: ["en"],
  electronFuses: {
    runAsNode: true,
    enableCookieEncryption: true,
    enableNodeOptionsEnvironmentVariable: false,
    enableNodeCliInspectArguments: testBuild,
    enableEmbeddedAsarIntegrityValidation: true,
    onlyLoadAppFromAsar: true,
    grantFileProtocolExtraPrivileges: false,
    resetAdHocDarwinSignature: true,
  },
  mac: {
    category: "public.app-category.developer-tools",
    identity: "-",
    artifactName: "${productName}-${version}-${arch}.${ext}",
    target: [
      { target: "dmg", arch: [arch] },
      { target: "zip", arch: [arch] },
    ],
    hardenedRuntime: true,
    gatekeeperAssess: false,
    entitlements: "build/entitlements.mac.plist",
    entitlementsInherit: "build/entitlements.mac.plist",
    notarize,
  },
  dmg: {
    writeUpdateInfo: false,
  },
  publish: updateUrl ? [{ provider: "generic", url: updateUrl }] : null,
};
