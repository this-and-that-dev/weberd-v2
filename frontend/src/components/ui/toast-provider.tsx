"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

type ToastVariant = "error" | "info" | "success";

type ToastMessage = {
  id: number;
  message: string;
  variant: ToastVariant;
};

type ToastContextValue = {
  showToast: (message: string, options?: { variant?: ToastVariant }) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);
const toastDurationMs = 3200;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const nextToastIdRef = useRef(0);

  const showToast = useCallback((message: string, options?: { variant?: ToastVariant }) => {
    nextToastIdRef.current += 1;

    setToast({
      id: nextToastIdRef.current,
      message,
      variant: options?.variant ?? "info",
    });
  }, []);

  useEffect(() => {
    if (!toast) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setToast(null);
    }, toastDurationMs);

    return () => window.clearTimeout(timeoutId);
  }, [toast]);

  const contextValue = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      <ToastViewport toast={toast} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error("useToast는 ToastProvider 안에서 사용해야 합니다.");
  }

  return context;
}

function ToastViewport({ toast }: { toast: ToastMessage | null }) {
  if (!toast) {
    return null;
  }

  const variantClassName = {
    error: "border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-text)]",
    info: "border-[var(--info-border)] bg-[var(--info-bg)] text-[var(--info-text)]",
    success: "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-text)]",
  }[toast.variant];

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className={`pointer-events-none fixed bottom-8 right-8 z-[100] w-[min(360px,calc(100vw-64px))] rounded-md border px-3 py-2 text-sm font-medium shadow-lg ${variantClassName}`}
      key={toast.id}
      role="status"
    >
      {toast.message}
    </div>
  );
}
