"use client";

import { Suspense, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

type LoadingOverlayMessage = "화면을 불러오는 중" | "팝업을 준비하는 중" | "변경 내용을 반영하는 중";

type LoadingOverlayOptions = {
  message?: LoadingOverlayMessage;
  description?: string;
};

type LoadingOverlayContextValue = {
  showLoading: (options?: LoadingOverlayOptions) => () => void;
  runWithLoading: <T>(work: () => Promise<T>, options?: LoadingOverlayOptions) => Promise<T>;
};

type LoadingOverlayState = {
  id: number;
  message: LoadingOverlayMessage;
  description?: string;
  visible: boolean;
};

const LoadingOverlayContext = createContext<LoadingOverlayContextValue | null>(null);
const overlayDelayMs = 200;

export function LoadingOverlayProvider({ children }: { children: React.ReactNode }) {
  const [overlay, setOverlay] = useState<LoadingOverlayState | null>(null);
  const nextOverlayIdRef = useRef(0);
  const activeOverlayIdRef = useRef<number | null>(null);
  const delayTimeoutRef = useRef<number | null>(null);

  const clearDelayTimeout = useCallback(() => {
    if (delayTimeoutRef.current !== null) {
      window.clearTimeout(delayTimeoutRef.current);
      delayTimeoutRef.current = null;
    }
  }, []);

  const hideLoading = useCallback((id: number) => {
    if (activeOverlayIdRef.current !== id) {
      return;
    }

    clearDelayTimeout();
    activeOverlayIdRef.current = null;
    setOverlay(null);
  }, [clearDelayTimeout]);

  const hideActiveLoading = useCallback(() => {
    if (activeOverlayIdRef.current === null) {
      return;
    }

    hideLoading(activeOverlayIdRef.current);
  }, [hideLoading]);

  const showLoading = useCallback((options?: LoadingOverlayOptions) => {
    nextOverlayIdRef.current += 1;
    const id = nextOverlayIdRef.current;
    activeOverlayIdRef.current = id;
    clearDelayTimeout();

    const message = options?.message ?? "화면을 불러오는 중";

    delayTimeoutRef.current = window.setTimeout(() => {
      if (activeOverlayIdRef.current !== id) {
        return;
      }

      setOverlay({
        id,
        message,
        description: options?.description,
        visible: true,
      });
    }, overlayDelayMs);

    return () => hideLoading(id);
  }, [clearDelayTimeout, hideLoading]);

  const runWithLoading = useCallback(async <T,>(work: () => Promise<T>, options?: LoadingOverlayOptions) => {
    const done = showLoading(options);

    try {
      return await work();
    } finally {
      done();
    }
  }, [showLoading]);

  useEffect(() => {
    return () => {
      clearDelayTimeout();
    };
  }, [clearDelayTimeout]);

  const contextValue = useMemo(() => ({ showLoading, runWithLoading }), [runWithLoading, showLoading]);

  return (
    <LoadingOverlayContext.Provider value={contextValue}>
      <Suspense fallback={null}>
        <LoadingOverlayRouteWatcher onRouteChange={hideActiveLoading} />
      </Suspense>
      <div aria-busy={overlay?.visible ? "true" : undefined}>{children}</div>
      <LoadingOverlayViewport overlay={overlay} />
    </LoadingOverlayContext.Provider>
  );
}

export function useLoadingOverlay() {
  const context = useContext(LoadingOverlayContext);

  if (!context) {
    throw new Error("useLoadingOverlay는 LoadingOverlayProvider 안에서 사용해야 합니다.");
  }

  return context;
}

function LoadingOverlayRouteWatcher({ onRouteChange }: { onRouteChange: () => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams.toString()}`;
  const previousRouteKeyRef = useRef(routeKey);

  useEffect(() => {
    if (previousRouteKeyRef.current === routeKey) {
      return;
    }

    previousRouteKeyRef.current = routeKey;
    onRouteChange();
  }, [onRouteChange, routeKey]);

  return null;
}

function LoadingOverlayViewport({ overlay }: { overlay: LoadingOverlayState | null }) {
  if (!overlay?.visible) {
    return null;
  }

  return (
    <div
      style={{
        alignItems: "center",
        background: "rgba(248, 250, 252, 0.68)",
        backdropFilter: "blur(3px)",
        WebkitBackdropFilter: "blur(3px)",
        bottom: 0,
        display: "flex",
        justifyContent: "center",
        left: 0,
        paddingLeft: "1rem",
        paddingRight: "1rem",
        position: "fixed",
        right: 0,
        top: 0,
        zIndex: 90,
      }}
    >
      <style>
        {`
          @keyframes weberd-loading-overlay-progress {
            0% { transform: translate3d(-120%, 0, 0); }
            50% { transform: translate3d(115%, 0, 0); }
            100% { transform: translate3d(235%, 0, 0); }
          }
        `}
      </style>
      <div
        aria-atomic="true"
        aria-live="polite"
        role="status"
        style={{
          background: "var(--surface)",
          border: "1px solid var(--border-subtle)",
          borderRadius: "0.375rem",
          boxShadow: "0 20px 45px rgba(15, 23, 42, 0.18)",
          maxWidth: "18rem",
          padding: "1rem",
          textAlign: "center",
          width: "100%",
        }}
      >
        <p className="text-sm font-semibold text-text-primary">{overlay.message}</p>
        {overlay.description ? <p className="mt-1 text-xs leading-5 text-text-secondary">{overlay.description}</p> : null}
        <div
          className="mt-3"
          style={{
            background: "var(--border-subtle)",
            borderRadius: "999px",
            height: "0.375rem",
            overflow: "hidden",
            position: "relative",
          }}
        >
          <div
            style={{
              animation: "weberd-loading-overlay-progress 1.1s ease-in-out infinite",
              background: "var(--accent)",
              borderRadius: "inherit",
              bottom: 0,
              left: 0,
              position: "absolute",
              top: 0,
              transform: "translate3d(-120%, 0, 0)",
              width: "45%",
              willChange: "transform",
            }}
          />
        </div>
      </div>
    </div>
  );
}
