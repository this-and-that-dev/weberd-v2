export type ParsedUserAvatar =
  | {
      kind: "image";
      src: string;
      label: string;
    }
  | {
      kind: "emoji";
      emoji: string;
      label: string;
    }
  | {
      kind: "initial";
      initial: string;
      label: string;
    };

export type ProfileImageInputResult =
  | {
      ok: true;
      value: string | null;
    }
  | {
      ok: false;
      message: string;
    };

export const PROFILE_IMAGE_EMPTY_VALUE: "";
export const PROFILE_IMAGE_MAX_DATA_URL_LENGTH: number;

export function getAvatarInitial(name?: string | null): string;

export function parseUserAvatar(input: {
  image?: string | null;
  name?: string | null;
}): ParsedUserAvatar;

export function normalizeProfileImageInput(rawValue: FormDataEntryValue | string | null | undefined): ProfileImageInputResult;
