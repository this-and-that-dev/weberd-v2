import Image from "next/image";

type BrandLogoProps = {
  className?: string;
  imageClassName?: string;
  mode?: "adaptive" | "fixed";
  priority?: boolean;
  showWordmark?: boolean;
  variant?: "default" | "header";
};

export function BrandLogo({
  className = "",
  imageClassName = "",
  mode = "adaptive",
  priority = false,
  showWordmark = true,
  variant = "default",
}: BrandLogoProps) {
  const width = showWordmark ? 130 : 34;
  const height = showWordmark ? 40 : 34;
  const imageClass = imageClassName || (showWordmark ? "h-10 w-[130px]" : "size-[34px]");
  const lightSrc = showWordmark ? "/brand/weberd-logo.svg" : "/icon.svg";
  const darkSrc = showWordmark
    ? "/brand/weberd-logo-dark.svg"
    : variant === "header"
      ? "/icon-header-dark.svg"
      : "/icon-dark.svg";

  if (mode === "fixed") {
    return (
      <span className={`inline-flex items-center ${className}`} aria-label="Web ERD">
        <Image src={lightSrc} alt="Web ERD" width={width} height={height} priority={priority} className={imageClass} />
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center ${className}`} aria-label="Web ERD">
      <Image
        src={lightSrc}
        alt="Web ERD"
        width={width}
        height={height}
        priority={priority}
        className={`brand-logo-light ${imageClass}`}
      />
      <Image
        src={darkSrc}
        alt="Web ERD"
        width={width}
        height={height}
        priority={priority}
        className={`brand-logo-dark hidden ${imageClass}`}
      />
    </span>
  );
}
