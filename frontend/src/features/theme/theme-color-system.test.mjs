import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const globalsSource = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");
const badgeSource = readFileSync(new URL("../../components/ui/badge.tsx", import.meta.url), "utf8");
const dashboardSource = readFileSync(new URL("../dashboard/project-dashboard.tsx", import.meta.url), "utf8");
const newProjectFormSource = readFileSync(new URL("../projects/new-project-form.tsx", import.meta.url), "utf8");
const projectEditFormSource = readFileSync(new URL("../projects/project-edit-form.tsx", import.meta.url), "utf8");
const newProjectMemberSetupSource = readFileSync(new URL("../projects/new-project-member-setup-field.tsx", import.meta.url), "utf8");
const projectMemberChipSource = readFileSync(new URL("../projects/project-member-chip.tsx", import.meta.url), "utf8");
const dbmsSelectFieldSource = readFileSync(new URL("../projects/dbms-select-field.tsx", import.meta.url), "utf8");
const projectWorkspaceSource = readFileSync(new URL("../projects/project-workspace-client.tsx", import.meta.url), "utf8");

function hexToRgb(hex) {
  const normalized = hex.replace("#", "");
  return {
    r: Number.parseInt(normalized.slice(0, 2), 16),
    g: Number.parseInt(normalized.slice(2, 4), 16),
    b: Number.parseInt(normalized.slice(4, 6), 16),
  };
}

function luminance(color) {
  const [r, g, b] = [color.r, color.g, color.b].map((value) => {
    const channel = value / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(leftHex, rightHex) {
  const left = luminance(hexToRgb(leftHex));
  const right = luminance(hexToRgb(rightHex));

  return (Math.max(left, right) + 0.05) / (Math.min(left, right) + 0.05);
}

function getCssVariable(source, selector, variableName) {
  const selectorIndex = source.indexOf(selector);
  assert.notEqual(selectorIndex, -1, `${selector} selector should exist`);
  const blockStart = source.indexOf("{", selectorIndex);
  const blockEnd = source.indexOf("}", blockStart);
  const block = source.slice(blockStart, blockEnd);
  const match = block.match(new RegExp(`${variableName}:\\s*(#[0-9a-fA-F]{6})`));

  assert.ok(match, `${variableName} should exist in ${selector}`);
  return match[1];
}

test("dark primary accent supports white text on action buttons", () => {
  const darkAccent = getCssVariable(globalsSource, ':root[data-theme="dark"]', "--accent");

  assert.ok(contrastRatio(darkAccent, "#ffffff") >= 4.5);
});

test("muted text remains readable on selected accent-muted surfaces", () => {
  const lightMuted = getCssVariable(globalsSource, ":root", "--text-muted");
  const lightAccentMuted = getCssVariable(globalsSource, ":root", "--accent-muted");
  const darkMuted = getCssVariable(globalsSource, ':root[data-theme="dark"]', "--text-muted");
  const darkAccentMuted = getCssVariable(globalsSource, ':root[data-theme="dark"]', "--accent-muted");

  assert.ok(contrastRatio(lightMuted, lightAccentMuted) >= 4.5);
  assert.ok(contrastRatio(darkMuted, darkAccentMuted) >= 4.5);
});

test("badge tones use theme-aware custom properties instead of light-only palettes", () => {
  assert.equal(badgeSource.includes("--badge-blue-bg"), true);
  assert.equal(badgeSource.includes("--badge-green-bg"), true);
  assert.equal(badgeSource.includes("bg-blue-50"), false);
  assert.equal(badgeSource.includes("text-blue-700"), false);
  assert.equal(badgeSource.includes("bg-green-50"), false);
  assert.equal(badgeSource.includes("text-green-700"), false);
});

test("informational surfaces avoid light-only blue panels", () => {
  assert.equal(dashboardSource.includes("bg-blue-50"), false);
  assert.equal(dashboardSource.includes("text-blue-700"), false);
  assert.equal(newProjectFormSource.includes("bg-blue-50"), false);
  assert.equal(newProjectFormSource.includes("text-blue-700"), false);
});

test("workspace folder form avoids white-only hover states", () => {
  assert.equal(projectWorkspaceSource.includes("hover:bg-white"), false);
});

test("project forms and member chips avoid white and blue-only theme islands", () => {
  for (const source of [
    projectEditFormSource,
    newProjectMemberSetupSource,
    projectMemberChipSource,
    dbmsSelectFieldSource,
  ]) {
    assert.equal(source.includes("bg-blue-50"), false);
    assert.equal(source.includes("text-blue-700"), false);
    assert.equal(source.includes("border-blue-200"), false);
    assert.equal(source.includes("bg-white"), false);
  }
});
