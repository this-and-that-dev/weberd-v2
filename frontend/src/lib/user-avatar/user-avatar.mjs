export const PROFILE_IMAGE_EMPTY_VALUE = "";
export const PROFILE_IMAGE_MAX_DATA_URL_LENGTH = 500_000;

const imageDataUrlPattern = /^data:image\/(png|jpe?g|webp);base64,[a-z0-9+/=\s]+$/i;

export function getAvatarInitial(name) {
  const trimmedName = typeof name === "string" ? name.trim() : "";

  if (!trimmedName) {
    return "?";
  }

  return Array.from(trimmedName)[0]?.toUpperCase() ?? "?";
}

export function parseUserAvatar({ image, name }) {
  const displayName = typeof name === "string" && name.trim() ? name.trim() : "사용자";

  if (typeof image === "string" && image.startsWith("emoji:")) {
    const emoji = image.slice("emoji:".length);

    if (emoji) {
      return {
        kind: "emoji",
        emoji,
        label: `${displayName} 프로필 이모티콘`,
      };
    }
  }

  if (typeof image === "string" && imageDataUrlPattern.test(image)) {
    return {
      kind: "image",
      src: image,
      label: `${displayName} 프로필 사진`,
    };
  }

  return {
    kind: "initial",
    initial: getAvatarInitial(name),
    label: `${displayName} 기본 프로필 아이콘`,
  };
}

export function normalizeProfileImageInput(rawValue) {
  const value = typeof rawValue === "string" ? rawValue.trim() : "";

  if (!value) {
    return {
      ok: true,
      value: null,
    };
  }

  if (value.startsWith("emoji:")) {
    const emoji = value.slice("emoji:".length).trim();

    if (!isSingleEmoji(emoji)) {
      return {
        ok: false,
        message: "이모티콘 1개만 입력해 주세요.",
      };
    }

    return {
      ok: true,
      value: `emoji:${emoji}`,
    };
  }

  if (!imageDataUrlPattern.test(value)) {
    return {
      ok: false,
      message: "JPG, PNG, WebP 파일만 사용할 수 있습니다.",
    };
  }

  if (value.length > PROFILE_IMAGE_MAX_DATA_URL_LENGTH) {
    return {
      ok: false,
      message: "프로필 사진은 256x256 기준의 작은 이미지로 등록해 주세요.",
    };
  }

  return {
    ok: true,
    value,
  };
}

function isSingleEmoji(value) {
  if (!value) {
    return false;
  }

  const segments = Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(value));

  return segments.length === 1 && /\p{Extended_Pictographic}/u.test(value);
}
