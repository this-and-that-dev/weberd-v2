"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { useLoadingOverlay } from "@/components/ui/loading-overlay-provider";

type LoadingLinkProps = ComponentProps<typeof Link> & {
  loadingMessage?: "화면을 불러오는 중" | "변경 내용을 반영하는 중";
  loadingDescription?: string;
};

export function LoadingLink({
  href,
  loadingDescription,
  loadingMessage = "화면을 불러오는 중",
  onClick,
  target,
  ...props
}: LoadingLinkProps) {
  const { showLoading } = useLoadingOverlay();

  return (
    <Link
      {...props}
      href={href}
      target={target}
      onClick={(event) => {
        onClick?.(event);

        if (event.defaultPrevented || target === "_blank" || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
          return;
        }

        if (isCurrentLocation(href)) {
          return;
        }

        showLoading({
          message: loadingMessage,
          description: loadingDescription,
        });
      }}
    />
  );
}

function isCurrentLocation(href: LoadingLinkProps["href"]) {
  if (typeof window === "undefined") {
    return false;
  }

  const hrefString = typeof href === "string" ? href : href.pathname ?? "";

  try {
    const targetUrl = new URL(hrefString, window.location.href);

    return `${targetUrl.pathname}${targetUrl.search}` === `${window.location.pathname}${window.location.search}`;
  } catch {
    return false;
  }
}
