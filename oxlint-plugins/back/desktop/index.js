import { definePlugin } from "../../kit/plugin.js";
import { browserWindowIsLockedDown } from "./browser-window-is-locked-down.js";
import { importsStayInBounds } from "./imports-stay-in-bounds.js";
import { ipcChannelsComeFromTheBridge } from "./ipc-channels-come-from-the-bridge.js";
import { mainEnablesTheSandbox } from "./main-enables-the-sandbox.js";
import { onlyAppProtocolRegistersSchemes } from "./only-app-protocol-registers-schemes.js";
import { onlyBrokerUsesIpcMain } from "./only-broker-uses-ipc-main.js";
import { onlyHostSupervisorSpawnsProcesses } from "./only-host-supervisor-spawns-processes.js";
import { onlyMainDrivesTheAppLifecycle } from "./only-main-drives-the-app-lifecycle.js";
import { onlyMainWindowLoadsTheApp } from "./only-main-window-loads-the-app.js";
import { onlySecurityOpensExternalUrls } from "./only-security-opens-external-urls.js";
import { preloadExposesOneBridge } from "./preload-exposes-one-bridge.js";

export default definePlugin("verdikt-desktop", [
  browserWindowIsLockedDown,
  onlyMainWindowLoadsTheApp,
  onlySecurityOpensExternalUrls,
  onlyBrokerUsesIpcMain,
  ipcChannelsComeFromTheBridge,
  preloadExposesOneBridge,
  importsStayInBounds,
  onlyAppProtocolRegistersSchemes,
  onlyHostSupervisorSpawnsProcesses,
  onlyMainDrivesTheAppLifecycle,
  mainEnablesTheSandbox,
]);
