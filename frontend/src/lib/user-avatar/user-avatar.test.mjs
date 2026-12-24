import assert from "node:assert/strict";
import test from "node:test";

import {
  getAvatarInitial,
  normalizeProfileImageInput,
  parseUserAvatar,
} from "./user-avatar.mjs";

test("user avatar parser supports photo data urls, emoji values, and fallback initials", () => {
  const photo = "data:image/png;base64,aGVsbG8=";

  assert.deepEqual(parseUserAvatar({ image: photo, name: "강민수" }), {
    kind: "image",
    src: photo,
    label: "강민수 프로필 사진",
  });
  assert.deepEqual(parseUserAvatar({ image: "emoji:🙂", name: "강민수" }), {
    kind: "emoji",
    emoji: "🙂",
    label: "강민수 프로필 이모티콘",
  });
  assert.deepEqual(parseUserAvatar({ image: null, name: "강민수" }), {
    kind: "initial",
    initial: "강",
    label: "강민수 기본 프로필 아이콘",
  });
});

test("avatar initial falls back safely when the name is missing", () => {
  assert.equal(getAvatarInitial("  alice"), "A");
  assert.equal(getAvatarInitial(""), "?");
  assert.equal(getAvatarInitial(null), "?");
});

test("profile image input validation allows supported avatar values only", () => {
  assert.equal(normalizeProfileImageInput("").ok, true);
  assert.equal(normalizeProfileImageInput("emoji:🙂").ok, true);
  assert.equal(normalizeProfileImageInput("emoji:🙂🙂").ok, false);
  assert.equal(normalizeProfileImageInput("data:image/webp;base64,aGVsbG8=").ok, true);
  assert.equal(normalizeProfileImageInput("data:image/gif;base64,aGVsbG8=").ok, false);
  assert.equal(normalizeProfileImageInput("https://example.com/avatar.png").ok, false);
});

test("profile image validation message reflects the reduced recommended size", () => {
  const result = normalizeProfileImageInput(`data:image/webp;base64,${"a".repeat(520_000)}`);

  assert.equal(result.ok, false);
  assert.equal(result.message, "프로필 사진은 256x256 기준의 작은 이미지로 등록해 주세요.");
});
