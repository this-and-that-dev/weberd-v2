"use client";

import { ImagePlus, Minus, Pencil, SmilePlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { UserAvatar } from "@/components/ui/avatar";
import { PROFILE_IMAGE_EMPTY_VALUE } from "@/lib/user-avatar/user-avatar.mjs";

type ProfileAvatarFieldProps = {
  email?: string | null;
  initialImage?: string | null;
  name: string;
};

const allowedImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const recommendedAvatarSize = 256;
const profileEmojiOptions = ["🙂", "😎", "🤓", "😊", "🔥", "✨", "🚀", "💡", "🛠️", "📘"];

export function ProfileAvatarField({ email, initialImage, name }: ProfileAvatarFieldProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [imageValue, setImageValue] = useState(initialImage ?? PROFILE_IMAGE_EMPTY_VALUE);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const hasCustomIcon = imageValue.length > 0;
  const actionButtonClass = hasCustomIcon
    ? "border-border-subtle bg-surface text-text-secondary hover:bg-surface-muted hover:text-text-primary"
    : "border-blue-200 bg-accent text-white hover:bg-blue-700";

  async function selectPhoto(file: File | null) {
    if (!file) {
      return;
    }

    if (!allowedImageTypes.has(file.type)) {
      setErrorMessage("JPG, PNG, WebP 파일만 사용할 수 있습니다.");
      return;
    }

    try {
      setImageValue(await resizeImageFile(file));
      setErrorMessage("");
      setIsMenuOpen(false);
    } catch {
      setErrorMessage("프로필 사진을 불러오지 못했습니다.");
    }
  }

  function applyEmoji(emoji: string) {
    setImageValue(`emoji:${emoji}`);
    setErrorMessage("");
    setIsMenuOpen(false);
  }

  function deleteIcon() {
    setImageValue(PROFILE_IMAGE_EMPTY_VALUE);
    setErrorMessage("");
    setIsMenuOpen(false);
  }

  useEffect(() => {
    if (!isMenuOpen) {
      return;
    }

    function closeIfOutside(event: MouseEvent) {
      const target = event.target;

      if (!(target instanceof Node) || menuRef.current?.contains(target)) {
        return;
      }

      setIsMenuOpen(false);
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", closeIfOutside);
    document.addEventListener("keydown", closeOnEscape);

    return () => {
      document.removeEventListener("mousedown", closeIfOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isMenuOpen]);

  return (
    <div className="space-y-2">
      <input name="profileImage" type="hidden" value={imageValue} />
      <input
        ref={fileInputRef}
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={(event) => void selectPhoto(event.target.files?.[0] ?? null)}
        type="file"
      />
      <div className="grid grid-cols-[4rem_minmax(0,1fr)] gap-x-3.5">
        <div className="relative inline-flex w-16 shrink-0" ref={menuRef}>
          <UserAvatar
            image={imageValue}
            name={name}
            size="lg"
            actionButton={
              <button
                aria-expanded={isMenuOpen}
                aria-haspopup="menu"
                aria-label={hasCustomIcon ? "프로필 아이콘 변경 메뉴 열기" : "프로필 아이콘 등록 메뉴 열기"}
                className={`absolute right-0 top-0 inline-flex size-6 -translate-y-1/4 translate-x-1/4 items-center justify-center rounded-full border text-sm font-bold leading-none shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-text-primary ${actionButtonClass}`}
                title={hasCustomIcon ? "프로필 아이콘 변경" : "프로필 아이콘 등록"}
                type="button"
                onClick={() => setIsMenuOpen((current) => !current)}
              >
                {hasCustomIcon ? <Pencil size={13} aria-hidden /> : <span aria-hidden>+</span>}
              </button>
            }
          />
          {isMenuOpen ? (
            <div
              className="absolute left-0 top-full z-20 mt-2 w-64 overflow-hidden rounded-md border border-border-subtle bg-surface text-sm shadow-lg"
              role="menu"
            >
              <button
                className="flex w-full items-center gap-2 border-b border-border-subtle px-3 py-2 text-left hover:bg-surface-muted"
                role="menuitem"
                type="button"
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus size={15} aria-hidden />
                사진 선택
              </button>
              <div className="border-b border-border-subtle p-3" role="none">
                <span className="flex items-center gap-2 text-sm font-medium">
                  <SmilePlus size={15} aria-hidden />
                  이모티콘 선택
                </span>
                <div className="mt-2 grid grid-cols-5 gap-1.5">
                  {profileEmojiOptions.map((emoji) => (
                    <button
                      aria-label={`프로필 이모티콘 ${emoji} 선택`}
                      className="inline-flex size-9 items-center justify-center rounded-md border border-border-subtle bg-surface text-lg transition hover:border-accent hover:bg-accent-muted"
                      key={emoji}
                      type="button"
                      onClick={() => applyEmoji(emoji)}
                    >
                      <span aria-hidden>{emoji}</span>
                    </button>
                  ))}
                </div>
              </div>
              <button
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-red-700 hover:bg-red-50"
                role="menuitem"
                type="button"
                onClick={deleteIcon}
              >
                <Minus size={15} aria-hidden />
                프로필 삭제
              </button>
            </div>
          ) : null}
        </div>
        <div className="flex min-h-16 flex-col min-w-0 pt-3">
          <p className="truncate text-lg font-semibold">{name}</p>
          <p className="mt-0 truncate text-sm text-text-secondary">{email || "이메일 없음"}</p>
        </div>
        <p className="col-start-2 mt-3 text-xs leading-5 text-text-muted">사진 또는 이모티콘을 등록해주세요.</p>
      </div>

      {errorMessage ? (
        <p className="rounded-md border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-xs text-[var(--danger-text)]">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}

async function resizeImageFile(file: File) {
  const image = await loadImage(file);
  const cropSize = Math.min(image.width, image.height);
  const sourceX = Math.max(0, Math.floor((image.width - cropSize) / 2));
  const sourceY = Math.max(0, Math.floor((image.height - cropSize) / 2));
  const canvas = document.createElement("canvas");
  canvas.width = recommendedAvatarSize;
  canvas.height = recommendedAvatarSize;
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Canvas context is not available.");
  }

  context.drawImage(image, sourceX, sourceY, cropSize, cropSize, 0, 0, recommendedAvatarSize, recommendedAvatarSize);

  return canvas.toDataURL(file.type === "image/png" ? "image/png" : "image/webp", 0.86);
}

function loadImage(file: File) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Image load failed."));
    };
    image.src = url;
  });
}
