import { beforeEach, expect, it, vi } from "vitest";

import type * as SettingsSections from "~/lib/settings-section";

type SettingsSectionModule = typeof SettingsSections;

let sections: SettingsSectionModule;

beforeEach(async () => {
  vi.resetModules();
  sections = await import("~/lib/settings-section");
});

it("opens Organization while no section has been visited", () => {
  expect(sections.lastSettingsSection()).toBe("organization");
});

it("opens the last section visited", () => {
  sections.rememberSettingsSection("shortcuts");
  sections.rememberSettingsSection("about");

  expect(sections.lastSettingsSection()).toBe("about");
});

it("gives each section its own address under /settings", () => {
  expect(sections.settingsPath("appearance")).toBe("/settings/appearance");
  expect(sections.settingsPath("editor")).toBe("/settings/editor");
  expect(sections.settingsPath("shortcuts")).toBe("/settings/shortcuts");
  expect(sections.settingsPath("scripts")).toBe("/settings/scripts");
  expect(sections.settingsPath("claude-code")).toBe("/settings/claude-code");
  expect(sections.settingsSectionAt("/settings/claude-code")).toBe(
    "claude-code",
  );
  expect(sections.settingsPath("agents")).toBe("/settings/agents");
  expect(sections.settingsSectionAt("/settings/agents")).toBe("agents");
  expect(sections.settingsPath("organization")).toBe("/settings/organization");
});

it("finds the section an address shows, and none outside Settings", () => {
  expect(sections.settingsSectionAt("/settings/about")).toBe("about");
  expect(sections.settingsSectionAt("/settings")).toBeNull();
  expect(sections.settingsSectionAt("/settings/unknown")).toBeNull();
  expect(sections.settingsSectionAt("/")).toBeNull();
});
