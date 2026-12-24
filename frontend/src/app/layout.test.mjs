import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const layoutSource = readFileSync(new URL("./layout.tsx", import.meta.url), "utf8");
const globalsSource = readFileSync(new URL("./globals.css", import.meta.url), "utf8");

test("root layout initializes the saved theme before pages render", () => {
  assert.equal(layoutSource.includes("weberd-user-settings"), true);
  assert.equal(layoutSource.includes("themeMode"), true);
  assert.equal(layoutSource.includes("document.documentElement.setAttribute(\"data-theme\", themeMode)"), true);
  assert.equal(layoutSource.includes("document.documentElement.removeAttribute(\"data-theme\")"), true);
});

test("root layout falls back to light theme when saved theme is missing or invalid", () => {
  assert.equal(layoutSource.includes('const fallbackThemeMode = "light";'), true);
  assert.equal(layoutSource.includes("const parsedSettings = raw ? JSON.parse(raw) : null;"), true);
  assert.equal(layoutSource.includes("const themeMode = resolveInitialThemeMode(parsedSettings, fallbackThemeMode);"), true);
  assert.equal(layoutSource.includes('document.documentElement.setAttribute("data-theme", fallbackThemeMode);'), true);
});

test("root layout migrates legacy darkMode settings before applying the initial theme", () => {
  assert.equal(layoutSource.includes("function resolveInitialThemeMode"), true);
  assert.equal(layoutSource.includes("typeof settings?.darkMode === \"boolean\""), true);
  assert.equal(layoutSource.includes('return settings.darkMode ? "dark" : "light";'), true);
});

test("system theme can follow the operating system dark preference", () => {
  assert.equal(globalsSource.includes("@media (prefers-color-scheme: dark)"), true);
  assert.equal(globalsSource.includes(":root:not([data-theme])"), true);
  assert.equal(globalsSource.includes("--script-preview-bg: #1e1e2e"), true);
});

test("root metadata exposes Web ERD brand icons for light and dark surfaces", () => {
  assert.equal(layoutSource.includes("icons:"), true);
  assert.equal(layoutSource.includes("metadataBase:"), true);
  assert.equal(layoutSource.includes("NEXT_PUBLIC_SITE_URL"), true);
  assert.equal(layoutSource.includes("openGraph:"), true);
  assert.equal(layoutSource.includes("opengraph-image.png"), true);
  assert.equal(layoutSource.includes("favicon.svg"), true);
  assert.equal(layoutSource.includes("icon.svg"), true);
  assert.equal(layoutSource.includes("icon-dark.svg"), true);
  assert.equal(layoutSource.includes("apple-icon.png"), true);

  assert.equal(existsSync(new URL("./favicon.svg", import.meta.url)), true);
  assert.equal(existsSync(new URL("./favicon.ico", import.meta.url)), true);
  assert.equal(existsSync(new URL("./icon.svg", import.meta.url)), true);
  assert.equal(existsSync(new URL("./icon-dark.svg", import.meta.url)), true);
  assert.equal(existsSync(new URL("./apple-icon.png", import.meta.url)), true);
  assert.equal(existsSync(new URL("./opengraph-image.png", import.meta.url)), true);
  assert.equal(existsSync(new URL("../../public/favicon.svg", import.meta.url)), true);
  assert.equal(existsSync(new URL("../../public/icon.svg", import.meta.url)), true);
  assert.equal(existsSync(new URL("../../public/icon-dark.svg", import.meta.url)), true);
  assert.equal(existsSync(new URL("../../public/apple-icon.png", import.meta.url)), true);
  assert.equal(existsSync(new URL("../../public/opengraph-image.png", import.meta.url)), true);
  assert.equal(existsSync(new URL("../../public/brand/weberd-logo.svg", import.meta.url)), true);
  assert.equal(existsSync(new URL("../../public/brand/weberd-logo-dark.svg", import.meta.url)), true);

  const faviconSvgSource = readFileSync(new URL("./favicon.svg", import.meta.url), "utf8");
  assert.equal(faviconSvgSource.includes("<style>"), true);
  assert.equal(faviconSvgSource.includes("@media (prefers-color-scheme: dark)"), true);
  assert.equal(faviconSvgSource.includes("ERD"), true);
  assert.equal(faviconSvgSource.includes("#d99b2b"), true);
});
