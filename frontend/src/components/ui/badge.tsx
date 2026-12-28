type BadgeTone = "blue" | "green" | "orange" | "slate" | "red";

const toneClassName: Record<BadgeTone, string> = {
  blue: "border-[var(--badge-blue-border)] bg-[var(--badge-blue-bg)] text-[var(--badge-blue-text)]",
  green: "border-[var(--badge-green-border)] bg-[var(--badge-green-bg)] text-[var(--badge-green-text)]",
  orange: "border-[var(--badge-orange-border)] bg-[var(--badge-orange-bg)] text-[var(--badge-orange-text)]",
  slate: "border-[var(--badge-slate-border)] bg-[var(--badge-slate-bg)] text-[var(--badge-slate-text)]",
  red: "border-[var(--badge-red-border)] bg-[var(--badge-red-bg)] text-[var(--badge-red-text)]",
};

export function Badge({
  children,
  className = "",
  tone = "slate",
}: {
  children: React.ReactNode;
  className?: string;
  tone?: BadgeTone;
}) {
  return (
    <span
      className={`inline-flex h-6 items-center rounded-[5px] border px-2 text-[11px] font-semibold tracking-[0.01em] ${toneClassName[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
