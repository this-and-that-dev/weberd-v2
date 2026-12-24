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
      className={`inline-flex size-8 items-center justify-center rounded-md border text-text-secondary transition hover:bg-surface-muted hover:text-text-primary ${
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
