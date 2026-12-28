type IconButtonProps = {
  label: string;
  children: React.ReactNode;
  active?: boolean;
};

export function IconButton({ label, children, active = false }: IconButtonProps) {
  return (
    <button
      aria-label={label}
      title={label}
      className={`inline-flex size-8 items-center justify-center rounded-[6px] border text-text-secondary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 hover:border-border hover:bg-surface-muted hover:text-text-primary ${
        active
          ? "border-accent bg-accent-muted text-accent"
          : "border-border-subtle bg-surface"
      }`}
      type="button"
    >
      {children}
    </button>
  );
}
