"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";

const SETTINGS_STORAGE_KEY = "weberd-user-settings";
const SETTINGS_CHANGED_EVENT = "weberd-user-settings-changed";

type SettingsData = {
  themeMode: "light" | "dark" | "system";
};

const defaultSettings: SettingsData = {
  themeMode: "light",
};

function parseSettings(raw?: string | null): SettingsData {
  try {
    if (!raw) {
      return defaultSettings;
    }

    const parsed = JSON.parse(raw) as Partial<SettingsData> & { darkMode?: boolean };
    const legacyThemeMode =
      typeof parsed.darkMode === "boolean"
        ? (parsed.darkMode ? "dark" : "light")
        : undefined;

    return {
      themeMode:
        parsed.themeMode === "light" || parsed.themeMode === "dark" || parsed.themeMode === "system"
          ? parsed.themeMode
          : legacyThemeMode ?? defaultSettings.themeMode,
    };
  } catch {
    return defaultSettings;
  }
}

function writeSettings(settings: SettingsData) {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    window.dispatchEvent(new Event(SETTINGS_CHANGED_EVENT));
  } catch {
    // 브라우저가 저장소 접근을 막아도 설정 화면 진입은 유지한다.
  }
}

function readStoredSettingsRaw() {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage.getItem(SETTINGS_STORAGE_KEY);
  } catch {
    return null;
  }
}

function applyTheme(mode: SettingsData["themeMode"]) {
  if (mode === "system") {
    document.documentElement.removeAttribute("data-theme");
    return;
  }

  document.documentElement.setAttribute("data-theme", mode);
}

function subscribeToSettings(callback: () => void) {
  function handleStorage(event: StorageEvent) {
    if (event.key === SETTINGS_STORAGE_KEY) {
      callback();
    }
  }

  window.addEventListener("storage", handleStorage);
  window.addEventListener(SETTINGS_CHANGED_EVENT, callback);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(SETTINGS_CHANGED_EVENT, callback);
  };
}

function getSettingsSnapshot() {
  return readStoredSettingsRaw() ?? "";
}

export function SettingsForm() {
  const settingsSnapshot = useSyncExternalStore(subscribeToSettings, getSettingsSnapshot, () => "");
  const settings = parseSettings(settingsSnapshot);
  const loading = false;

  useEffect(() => {
    applyTheme(settings.themeMode);
  }, [settings.themeMode]);

  if (loading) {
    return (
      <div className="flex justify-center">
        <p className="rounded-md border border-border-subtle bg-surface-muted px-3 py-2 text-sm text-text-secondary">설정 불러오는 중...</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-md border border-border-subtle bg-surface-muted p-4">
        <div className="flex items-center gap-2">
          <Moon size={16} aria-hidden />
          <h2 className="text-sm font-semibold">테마</h2>
        </div>
        <p className="mt-2 text-xs text-text-secondary">라이트, 다크, 시스템 테마를 선택할 수 있습니다.</p>
        <div className="mt-3 flex gap-2">
          <label
            className={`inline-flex min-w-0 flex-1 cursor-pointer items-center justify-center rounded-md border px-2 py-2 text-xs font-medium transition ${
              settings.themeMode === "light"
                ? "border-accent bg-accent text-white shadow-sm"
                : "border-border-subtle bg-surface text-text-primary hover:border-accent hover:text-text-primary"
            }`}
          >
            <input
              className="sr-only"
              name="themeMode"
              onChange={() => {
                const next = { ...settings, themeMode: "light" as const };
                applyTheme(next.themeMode);
                writeSettings(next);
              }}
              type="radio"
              checked={settings.themeMode === "light"}
            />
            <Sun size={14} aria-hidden />
            <span className="ml-1.5">라이트</span>
          </label>

          <label
            className={`inline-flex min-w-0 flex-1 cursor-pointer items-center justify-center rounded-md border px-2 py-2 text-xs font-medium transition ${
              settings.themeMode === "dark"
                ? "border-accent bg-accent text-white shadow-sm"
                : "border-border-subtle bg-surface text-text-primary hover:border-accent hover:text-text-primary"
            }`}
          >
            <input
              className="sr-only"
              name="themeMode"
              onChange={() => {
                const next = { ...settings, themeMode: "dark" as const };
                applyTheme(next.themeMode);
                writeSettings(next);
              }}
              type="radio"
              checked={settings.themeMode === "dark"}
            />
            <Moon size={14} aria-hidden />
            <span className="ml-1.5">다크</span>
          </label>

          <label
            className={`inline-flex min-w-0 flex-1 cursor-pointer items-center justify-center rounded-md border px-2 py-2 text-xs font-medium transition ${
              settings.themeMode === "system"
                ? "border-accent bg-accent text-white shadow-sm"
                : "border-border-subtle bg-surface text-text-primary hover:border-accent hover:text-text-primary"
            }`}
          >
            <input
              className="sr-only"
              name="themeMode"
              onChange={() => {
                const next = { ...settings, themeMode: "system" as const };
                applyTheme(next.themeMode);
                writeSettings(next);
              }}
              type="radio"
              checked={settings.themeMode === "system"}
            />
            <span className="ml-1.5">시스템</span>
          </label>
        </div>
      </div>

      <p className="text-xs text-text-muted">테마 설정은 현재 브라우저 기준으로 저장됩니다.</p>
    </div>
  );
}
