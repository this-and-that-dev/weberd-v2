"use client";

import { Eye, EyeOff } from "lucide-react";

export function formatPhoneNumber(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 11);

  if (digits.length <= 3) {
    return digits;
  }

  if (digits.length <= 7) {
    return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  }

  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
}

export function PasswordField({
  label,
  name,
  value,
  visible,
  error,
  autoComplete,
  onChange,
  onToggleVisible,
}: {
  label: string;
  name: string;
  value: string;
  visible: boolean;
  error?: string;
  autoComplete?: string;
  onChange: (value: string) => void;
  onToggleVisible: () => void;
}) {
  return (
    <label className="block">
      <span className="text-sm font-semibold">{label}</span>
      <span className="relative mt-2 block">
        <input
          autoComplete={autoComplete}
          className="h-10 w-full rounded-md border border-border bg-background/50 px-3 pr-10 text-sm text-text-primary outline-none transition-colors focus:border-accent focus:bg-surface focus:ring-2 focus:ring-accent/15"
          name={name}
          onChange={(event) => onChange(event.target.value)}
          required
          type={visible ? "text" : "password"}
          value={value}
        />
        <button
          aria-label={visible ? `${label} 숨기기` : `${label} 보기`}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-md text-text-muted hover:text-text-primary focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-1"
          onClick={onToggleVisible}
          type="button"
        >
          {visible ? <EyeOff size={17} aria-hidden /> : <Eye size={17} aria-hidden />}
        </button>
      </span>
      {error ? <span className="mt-1 block text-xs font-medium text-red-600">{error}</span> : null}
    </label>
  );
}

export function Field({
  label,
  name,
  type = "text",
  error,
  autoComplete,
  inputMode,
  maxLength,
  placeholder,
  value,
  required = true,
  onChange,
}: {
  label: string;
  name: string;
  type?: string;
  error?: string;
  autoComplete?: string;
  inputMode?: "none" | "text" | "tel" | "url" | "email" | "numeric" | "decimal" | "search";
  maxLength?: number;
  placeholder?: string;
  value?: string;
  required?: boolean;
  onChange?: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="text-sm font-semibold">{label}</span>
      <input
        autoComplete={autoComplete}
        className="mt-2 h-10 w-full rounded-md border border-border bg-background/50 px-3 text-sm text-text-primary outline-none transition-colors focus:border-accent focus:bg-surface focus:ring-2 focus:ring-accent/15"
        inputMode={inputMode}
        maxLength={maxLength}
        name={name}
        onChange={onChange ? (event) => onChange(event.target.value) : undefined}
        placeholder={placeholder}
        required={required}
        type={type}
        value={value}
      />
      {error ? <span className="mt-1 block text-xs font-medium text-red-600">{error}</span> : null}
    </label>
  );
}
