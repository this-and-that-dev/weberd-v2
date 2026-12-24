import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const source = readFileSync(new URL("./new-project-form.tsx", import.meta.url), "utf8");
const pageSource = readFileSync(new URL("../../app/projects/new/page.tsx", import.meta.url), "utf8");

test("new project form uses a natural dashboard back link", () => {
  assert.equal(source.includes("대시보드로 돌아가기"), true);
  assert.equal(source.includes(">대시보드<"), false);
  assert.equal(source.includes("border border-border-subtle px-2"), false);
});

test("new project form shows contextual explanations as field help on one-column layouts", () => {
  assert.equal(source.includes("lg:hidden"), true);
  assert.equal(source.includes("hidden space-y-3 rounded-md border border-border-subtle p-4 lg:block"), true);
  assert.equal(source.includes("생성 후 DBMS는 변경할 수 없습니다."), true);
  assert.equal(source.includes("업무 폴더는 프로젝트 생성 후 빈 상태에서 직접 만듭니다."), true);
  assert.equal(source.includes("추가한 회원은 현재 멤버로 등록됩니다."), true);
  assert.equal(source.includes("추가한 멤버는 편집자로 등록됩니다."), false);
  assert.equal(source.includes("새 멤버는 현재 멤버로 추가됩니다."), true);
  assert.equal(source.includes("새 멤버는 편집자로만 추가할 수 있습니다."), false);
  assert.equal(source.includes("생성이 완료되면 프로젝트 상세 화면으로 이동합니다."), true);
});

test("new project inline explanations are subtle callouts, not full cards", () => {
  assert.equal(source.includes("<ProjectFormInlineHint"), false);
  assert.equal(source.includes("rounded-md border border-border-subtle bg-surface-muted p-3 lg:hidden"), false);
  assert.equal(source.includes("border-l border-border-subtle pl-3 text-xs leading-5 text-text-secondary lg:hidden"), false);
  assert.equal(source.includes("rounded-md bg-surface-muted/60 px-2.5 py-2 text-xs leading-5 text-text-secondary lg:hidden"), true);
});

test("new project form avoids a nested input card on one-column layouts", () => {
  assert.equal(source.includes("space-y-5 rounded-md border border-border-subtle p-4"), false);
  assert.equal(source.includes("space-y-5 lg:rounded-md lg:border lg:border-border-subtle lg:p-4"), true);
});

test("new project form uses the folder tree icon for workspace structure guidance", () => {
  assert.equal(source.includes("FolderTree"), true);
  assert.equal(source.includes("<FolderTree size={16} aria-hidden />"), true);
});

test("new project page does not fail when a selectable member email cannot be decrypted", () => {
  assert.equal(pageSource.includes("safeDecryptUserPii"), true);
  assert.equal(pageSource.includes("member.emailEncrypted ? decryptUserPii(member.emailEncrypted) : \"\""), false);
});
