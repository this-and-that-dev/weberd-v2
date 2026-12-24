import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const brandLogoUrl = new URL("./brand-logo.tsx", import.meta.url);
const brandLogoSource = existsSync(brandLogoUrl) ? readFileSync(brandLogoUrl, "utf8") : "";
const appShellSource = readFileSync(new URL("../layout/app-shell.tsx", import.meta.url), "utf8");
const authShellSource = readFileSync(new URL("../../features/auth/auth-page-shell.tsx", import.meta.url), "utf8");
const introPageSource = readFileSync(new URL("../../app/intro/page.tsx", import.meta.url), "utf8");
const projectHeaderSource = readFileSync(new URL("../../features/projects/project-header.tsx", import.meta.url), "utf8");

test("shared brand logo switches between light and dark logo assets", () => {
  assert.equal(existsSync(brandLogoUrl), true);
  assert.equal(brandLogoSource.includes("/brand/weberd-logo.svg"), true);
  assert.equal(brandLogoSource.includes("/brand/weberd-logo-dark.svg"), true);
  assert.equal(brandLogoSource.includes('const lightSrc = showWordmark ? "/brand/weberd-logo.svg" : "/icon.svg";'), true);
  assert.equal(brandLogoSource.includes("/icon-header.svg"), false);
  assert.equal(brandLogoSource.includes("/icon-header-dark.svg"), true);
  assert.equal(brandLogoSource.includes("brand-logo-light"), true);
  assert.equal(brandLogoSource.includes("brand-logo-dark"), true);
});

test("global shells use the shared Web ERD logo instead of ad hoc brand marks", () => {
  assert.equal(appShellSource.includes("@/components/ui/brand-logo"), true);
  assert.equal(appShellSource.includes('variant="header"'), true);
  assert.equal(appShellSource.includes('mode="fixed"'), false);
  assert.equal(authShellSource.includes("@/components/ui/brand-logo"), true);
  assert.equal(authShellSource.includes("<BrandLogo"), true);
  assert.equal(authShellSource.includes('showWordmark={false}'), true);
  assert.equal(authShellSource.includes("Web ERD"), true);
  assert.equal(introPageSource.includes("@/components/ui/brand-logo"), true);
  assert.equal(introPageSource.includes("<BrandLogo"), true);
  assert.equal(introPageSource.includes('showWordmark={false}'), true);
  assert.equal(introPageSource.includes("Web ERD"), true);
  assert.equal(projectHeaderSource.includes("@/components/ui/brand-logo"), false);
});

test("app header logo stays adaptive so it follows the selected theme", () => {
  assert.match(appShellSource, /<BrandLogo imageClassName="size-\[38px\]" showWordmark=\{false\} variant="header" \/>/);
});

test("public and auth page containers use the global 1440px width", () => {
  assert.equal(authShellSource.includes("max-w-7xl"), false);
  assert.equal(introPageSource.includes("max-w-7xl"), false);
  assert.equal(authShellSource.includes("max-w-[1440px]"), true);
  assert.equal(introPageSource.includes("max-w-[1440px]"), true);
});
