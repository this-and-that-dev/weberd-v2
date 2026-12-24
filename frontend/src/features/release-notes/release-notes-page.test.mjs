import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const pageUrl = new URL("../../app/updates/page.tsx", import.meta.url);
const appShellUrl = new URL("../../components/layout/app-shell.tsx", import.meta.url);
const listUrl = new URL("./release-notes-list.tsx", import.meta.url);
const typesUrl = new URL("./release-notes-types.ts", import.meta.url);
const dataUrl = new URL("../../data/releases/releases.json", import.meta.url);

test("updates page is protected and renders release notes in the app shell", () => {
  const page = readFileSync(pageUrl, "utf8");

  assert.match(page, /requireUser\("\/updates"\)/);
  assert.match(page, /AppShell/);
  assert.match(page, /releasesData/);
  assert.match(page, /ReleaseNotesList/);
});

test("app shell user menu links to updates", () => {
  const appShell = readFileSync(appShellUrl, "utf8");

  assert.match(
    appShell,
    /const accountMenuItems = \[\s*\{ label: "내정보", href: "\/profile", icon: User \},\s*\{ label: "설정", href: "\/settings", icon: Settings \},\s*\];/,
  );
  assert.match(
    appShell,
    /href="\/updates"[\s\S]*?<Megaphone size=\{15\} aria-hidden \/>[\s\S]*?업데이트[\s\S]*?href="\/feedback"[\s\S]*?<MessageSquare size=\{15\} aria-hidden \/>[\s\S]*?피드백/,
  );
});

test("release notes list uses public release fields and hides internal tracking fields", () => {
  const list = readFileSync(listUrl, "utf8");
  const types = readFileSync(typesUrl, "utf8");
  const data = JSON.parse(readFileSync(dataUrl, "utf8"));

  assert.match(types, /ReleaseNoteSection/);
  assert.match(types, /ReleaseNote/);
  assert.match(list, /업데이트/);
  assert.match(list, /아직 공개된 업데이트가 없습니다\./);
  assert.match(list, /<details/);
  assert.match(list, /<summary/);
  assert.match(list, /section\.title\} \{section\.items\.length\}건/);
  assert.match(list, /자세히 보기/);
  assert.match(list, /flex flex-col gap-4 border-t/);
  assert.doesNotMatch(list, /md:grid-cols-3/);
  assert.match(list, /sort/);
  assert.doesNotMatch(list, /commitRange/);
  assert.doesNotMatch(list, /relatedFeedbackIds/);
  assert.ok(data.releases.length > 0);
  assert.ok(data.releases.some((release) => release.commitRange || release.relatedFeedbackIds));
});
