import { parseUserAvatar } from "@/lib/user-avatar/user-avatar.mjs";

type UserAvatarSize = "xs" | "sm" | "md" | "lg";

type UserAvatarProps = {
  actionButton?: React.ReactNode;
  className?: string;
  image?: string | null;
  name?: string | null;
  size?: UserAvatarSize;
};

const avatarSizeClass: Record<UserAvatarSize, string> = {
  xs: "size-6 text-[11px]",
  sm: "size-8 text-sm",
  md: "size-10 text-base",
  lg: "size-16 text-2xl",
};

export function UserAvatar({ actionButton, className = "", image, name, size = "md" }: UserAvatarProps) {
  const avatar = parseUserAvatar({ image, name });
  const sizeClass = avatarSizeClass[size];

  return (
    <span className={`relative inline-flex shrink-0 ${className}`}>
      <span
        aria-label={avatar.label}
        className={`inline-flex ${sizeClass} items-center justify-center overflow-hidden rounded-full border border-border-subtle bg-accent-muted font-bold text-accent`}
        role="img"
      >
        {avatar.kind === "image" ? (
          // 프로필 이미지는 작은 data URL만 허용하므로 next/image 최적화 대상에서 제외한다.
          // eslint-disable-next-line @next/next/no-img-element
          <img alt="" className="h-full w-full object-cover" src={avatar.src} />
        ) : avatar.kind === "emoji" ? (
          <span aria-hidden className="leading-none">
            {avatar.emoji}
          </span>
        ) : (
          <span aria-hidden>{avatar.initial}</span>
        )}
      </span>
      {actionButton}
    </span>
  );
}
