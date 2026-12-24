import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const avatarSource = readFileSync(new URL("./avatar.tsx", import.meta.url), "utf8");
const appShellSource = readFileSync(new URL("../layout/app-shell.tsx", import.meta.url), "utf8");
const profileSource = readFileSync(new URL("../../app/profile/page.tsx", import.meta.url), "utf8");
const profileFieldSource = readFileSync(new URL("../../features/account/profile-avatar-field.tsx", import.meta.url), "utf8");

test("shared avatar renders image, emoji, and initial variants from one parser", () => {
  assert.equal(avatarSource.includes("parseUserAvatar"), true);
  assert.equal(avatarSource.includes('avatar.kind === "image"'), true);
  assert.equal(avatarSource.includes('avatar.kind === "emoji"'), true);
  assert.equal(avatarSource.includes("avatar.initial"), true);
  assert.equal(avatarSource.includes("rounded-full"), true);
});

test("shared avatar keeps non-profile icons slightly larger while leaving profile editor size stable", () => {
  assert.equal(avatarSource.includes('xs: "size-6 text-[11px]"'), true);
  assert.equal(avatarSource.includes('sm: "size-8 text-sm"'), true);
  assert.equal(avatarSource.includes('md: "size-10 text-base"'), true);
  assert.equal(avatarSource.includes('lg: "size-16 text-2xl"'), true);
});

test("profile page owns avatar editing with a top-right action menu", () => {
  assert.equal(profileSource.includes("ProfileAvatarField"), true);
  assert.equal(profileSource.includes("image: true"), true);
  assert.equal(profileFieldSource.includes('name="profileImage"'), true);
  assert.equal(profileFieldSource.includes("right-0 top-0"), true);
  assert.equal(profileFieldSource.includes("Camera"), false);
  assert.equal(profileFieldSource.includes("Pencil"), true);
  assert.equal(profileFieldSource.includes("hasCustomIcon ? <Pencil size={13} aria-hidden /> : <span aria-hidden>+</span>"), true);
  assert.equal(profileFieldSource.includes("hasCustomIcon ?"), true);
  assert.equal(profileFieldSource.includes("bg-surface text-text-secondary hover:bg-surface-muted"), true);
  assert.equal(profileFieldSource.includes("bg-accent text-white hover:bg-blue-700"), true);
  assert.equal(profileFieldSource.includes("사진 선택"), true);
  assert.equal(profileFieldSource.includes("이모티콘 선택"), true);
  assert.equal(profileFieldSource.includes("프로필 삭제"), true);
  assert.equal(profileFieldSource.includes("아이콘 삭제"), false);
});

test("profile avatar menu is a compact dropdown with predefined emoji choices", () => {
  assert.equal(profileFieldSource.includes("profileEmojiOptions"), true);
  assert.equal(profileFieldSource.includes("profileEmojiOptions.map"), true);
  assert.equal(profileFieldSource.includes("absolute left-0 top-full"), true);
  assert.equal(profileFieldSource.includes("aria-label={`프로필 이모티콘 ${emoji} 선택`}"), true);
  assert.equal(profileFieldSource.includes('setImageValue(`emoji:${emoji}`)'), true);
  assert.equal(profileFieldSource.includes('aria-label="프로필 이모티콘"'), false);
});

test("profile photo processing crops and resizes to the reduced recommended size", () => {
  assert.equal(profileFieldSource.includes("const recommendedAvatarSize = 256;"), true);
  assert.equal(profileFieldSource.includes("const cropSize = Math.min(image.width, image.height);"), true);
  assert.equal(profileFieldSource.includes("const sourceX = Math.max(0, Math.floor((image.width - cropSize) / 2));"), true);
  assert.equal(profileFieldSource.includes("canvas.width = recommendedAvatarSize;"), true);
  assert.equal(profileFieldSource.includes("canvas.height = recommendedAvatarSize;"), true);
  assert.equal(profileFieldSource.includes("context.drawImage(image, sourceX, sourceY, cropSize, cropSize, 0, 0, recommendedAvatarSize, recommendedAvatarSize);"), true);
});

test("profile avatar helper copy asks the user to register a photo or emoji", () => {
  assert.equal(profileSource.includes("email={email}"), true);
  assert.equal(profileFieldSource.includes("email?: string | null;"), true);
  assert.equal(profileFieldSource.includes("grid grid-cols-[4rem_minmax(0,1fr)] gap-x-3.5"), true);
  assert.equal(profileFieldSource.includes("relative inline-flex w-16 shrink-0"), true);
  assert.equal(profileFieldSource.includes("min-h-16 flex-col"), true);
  assert.equal(profileFieldSource.includes("pt-3"), true);
  assert.equal(profileFieldSource.includes("text-lg font-semibold"), true);
  assert.equal(profileFieldSource.includes("{name}"), true);
  assert.equal(profileFieldSource.includes("mt-0 truncate text-sm text-text-secondary"), true);
  assert.equal(profileFieldSource.includes("{email || \"이메일 없음\"}"), true);
  assert.equal(profileFieldSource.includes("대표 프로필"), false);
  assert.equal(profileFieldSource.includes(">프로필 아이콘<"), false);
  assert.equal(profileFieldSource.includes("col-start-2 mt-3 text-xs leading-5 text-text-muted"), true);
  assert.equal(profileFieldSource.includes("사진 또는 이모티콘을 등록해주세요."), true);
  assert.equal(profileFieldSource.includes("없으면 이름 첫 글자가 표시됩니다."), false);
});

test("profile avatar dropdown closes on outside click and escape", () => {
  assert.equal(profileFieldSource.includes("menuRef"), true);
  assert.equal(profileFieldSource.includes('document.addEventListener("mousedown", closeIfOutside)'), true);
  assert.equal(profileFieldSource.includes('document.addEventListener("keydown", closeOnEscape)'), true);
  assert.equal(profileFieldSource.includes('event.key === "Escape"'), true);
});

test("header user button remains the existing icon while the menu summary uses avatar", () => {
  assert.equal(appShellSource.includes("<CircleUserRound size={17} aria-hidden />"), true);
  assert.equal(appShellSource.includes("<UserAvatar"), true);
  assert.equal(appShellSource.indexOf("<CircleUserRound size={17} aria-hidden />") < appShellSource.indexOf("<UserAvatar"), true);
});
