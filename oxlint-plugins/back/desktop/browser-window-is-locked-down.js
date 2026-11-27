import {
  collectImports,
  isMainFile,
  locateRuntimeFile,
  noImports,
  readImported,
  readPropertyKey,
  unwrap,
} from "./desktop-file.js";

const windowFactory = "main-window.ts";

const required = [
  { key: "contextIsolation", value: true },
  { key: "sandbox", value: true },
  { key: "nodeIntegration", value: false },
];

const unsafe = new Map([
  ["nodeIntegrationInWorker", true],
  ["nodeIntegrationInSubFrames", true],
  ["webSecurity", false],
  ["allowRunningInsecureContent", true],
  ["experimentalFeatures", true],
  ["webviewTag", true],
]);

const anyValue = new Set(["enableBlinkFeatures"]);

const why = {
  nodeIntegrationInWorker: "workers would get Node.",
  nodeIntegrationInSubFrames: "frames would get the preload and Node.",
  webSecurity:
    "it turns off the same-origin policy and lets any page read local files.",
  allowRunningInsecureContent:
    "it lets an https page run scripts fetched over plain http.",
  experimentalFeatures:
    "it switches on Chromium features that have not been hardened.",
  webviewTag: "a `<webview>` embeds pages with their own, looser settings.",
  enableBlinkFeatures:
    "it switches on Blink features Electron leaves off by default.",
};

export const browserWindowIsLockedDown = {
  id: "browser-window-is-locked-down",
  meta: {
    type: "problem",
    docs: {
      description:
        "Allow `new BrowserWindow` only in apps/desktop/src/main/main-window.ts and require literal webPreferences that keep the renderer isolated, sandboxed and without Node.",
    },
    schema: [],
    messages: {
      misplaced:
        "Only `src/main/main-window.ts` creates a `BrowserWindow`, so the renderer's security settings are written once and reviewed in one place. Call `createMainWindow()` from `./main-window.js`, or add a factory next to it there.",
      unreadable:
        "This `BrowserWindow` gets options the linter cannot read, so nothing proves its renderer stays isolated and sandboxed. Pass an object literal whose `webPreferences` is an object literal too, without spreads in `webPreferences` and without spreads that could carry one.",
      missing:
        "`webPreferences` must set `{{key}}: {{value}}` literally: Electron's default can change between versions or with other flags, and without it the page can reach Node or the preload's scope. Add `{{key}}: {{value}}`.",
      unsafe:
        "`webPreferences.{{key}}` is set to a value that opens the renderer: {{why}} Remove `{{key}}` or set it to its safe value.",
    },
  },
  create(context) {
    const place = locateRuntimeFile(context.filename);
    if (place === null) return {};
    const allowedHere = isMainFile(place, windowFactory);
    let electron = noImports();
    return {
      Program(program) {
        electron = collectImports(program, "electron");
      },
      NewExpression(node) {
        if (readImported(node.callee, electron) !== "BrowserWindow") return;
        if (!allowedHere) context.report({ node, messageId: "misplaced" });
        checkOptions(context, node);
      },
    };
  },
};

function checkOptions(context, node) {
  const options = unwrap(node.arguments[0]);
  if (options?.type !== "ObjectExpression") {
    context.report({ node, messageId: "unreadable" });
    return;
  }
  const spread = options.properties.find(
    (property) =>
      property.type === "SpreadElement" &&
      mayCarryPreferences(property.argument),
  );
  if (spread !== undefined) {
    context.report({ node: spread, messageId: "unreadable" });
    return;
  }
  const preferences = unwrap(
    options.properties.findLast(
      (property) =>
        property.type !== "SpreadElement" &&
        readPropertyKey(property) === "webPreferences",
    )?.value,
  );
  if (
    preferences?.type !== "ObjectExpression" ||
    preferences.properties.some((property) => property.type !== "Property")
  ) {
    context.report({ node: preferences ?? node, messageId: "unreadable" });
    return;
  }
  const values = new Map();
  for (const property of preferences.properties) {
    const key = readPropertyKey(property);
    if (key !== null) values.set(key, property);
  }
  for (const { key, value } of required) {
    const property = values.get(key);
    if (property === undefined || readBoolean(property.value) !== value)
      context.report({
        node: property ?? preferences,
        messageId: "missing",
        data: { key, value: String(value) },
      });
  }
  for (const [key, property] of values) {
    const opened =
      anyValue.has(key) ||
      (unsafe.has(key) && readBoolean(property.value) !== !unsafe.get(key));
    if (opened)
      context.report({
        node: property,
        messageId: "unsafe",
        data: { key, why: why[key] },
      });
  }
}

function readBoolean(node) {
  const value = unwrap(node);
  return value?.type === "Literal" && typeof value.value === "boolean"
    ? value.value
    : null;
}

function mayCarryPreferences(expression) {
  const value = unwrap(expression);
  if (value?.type === "ObjectExpression")
    return value.properties.some(
      (property) =>
        property.type !== "Property" ||
        readPropertyKey(property) === "webPreferences" ||
        readPropertyKey(property) === null,
    );
  if (value?.type === "ConditionalExpression")
    return (
      mayCarryPreferences(value.consequent) ||
      mayCarryPreferences(value.alternate)
    );
  if (value?.type === "LogicalExpression")
    return mayCarryPreferences(value.right);
  return true;
}
