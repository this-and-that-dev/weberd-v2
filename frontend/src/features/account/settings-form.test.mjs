import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const settingsFormSource = readFileSync(new URL("./settings-form.tsx", import.meta.url), "utf8");

test("settings form keeps first client render deterministic before reading localStorage", () => {
  assert.equal(settingsFormSource.includes("useSyncExternalStore"), true);
  assert.equal(settingsFormSource.includes("window.localStorage.getItem(SETTINGS_STORAGE_KEY)"), true);
  assert.equal(settingsFormSource.includes("useSyncExternalStore(subscribeToSettings, getSettingsSnapshot, () => \"\")"), true);
  assert.equal(settingsFormSource.includes("SETTINGS_CHANGED_EVENT"), true);

  const settingsFormStart = settingsFormSource.indexOf("export function SettingsForm()");
  const firstEffectStart = settingsFormSource.indexOf("useEffect", settingsFormStart);
  const firstRenderSource = settingsFormSource.slice(settingsFormStart, firstEffectStart);

  assert.equal(firstRenderSource.includes("window"), false);
  assert.equal(firstRenderSource.includes("localStorage"), false);
  assert.equal(firstRenderSource.includes("setSettings"), false);
});

test("settings form defaults to light theme until the user explicitly chooses system", () => {
  assert.match(settingsFormSource, /const defaultSettings: SettingsData = \{\s*themeMode: "light",\s*\};/);
  assert.equal(settingsFormSource.includes('legacyThemeMode ?? defaultSettings.themeMode'), true);
});
