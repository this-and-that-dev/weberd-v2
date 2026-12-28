import type { ReactNode } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/ui/brand-logo";
import { AuthLoginReturnLink } from "@/features/auth/auth-navigation-actions";

export function AuthPageShell({
  children,
  description,
  loginReturnHref,
  showCardBrand = true,
  showCardBrandLabel = true,
  showDescription = true,
  showTopHeader = false,
  title,
}: {
  children: ReactNode;
  description: string;
  loginReturnHref?: string;
  showCardBrand?: boolean;
  showCardBrandLabel?: boolean;
  showDescription?: boolean;
  showTopHeader?: boolean;
  title: string;
}) {
  return (
    <main className="drafting-grid-bg min-h-screen bg-background text-text-primary">
      {showTopHeader ? (
        <header className="fixed inset-x-0 top-0 z-40 border-b border-border-subtle bg-surface/95 backdrop-blur-sm">
          <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-2.5 px-4 sm:px-6">
            <Link className="inline-flex shrink-0 items-center gap-2.5" href="/intro" aria-label="Web ERD 소개">
              <span className="inline-flex size-9 items-center justify-center rounded-[7px] border border-border-subtle bg-surface shadow-[0_1px_2px_rgb(20_25_35/6%)]">
                <BrandLogo className="shrink-0" imageClassName="size-8" showWordmark={false} priority variant="header" />
              </span>
              <span className="text-base font-bold tracking-[-0.02em] text-text-primary">Web ERD</span>
            </Link>
          </div>
        </header>
      ) : null}
      <div className={`flex min-h-screen items-center justify-center px-4 py-10 ${showTopHeader ? "pt-24" : ""}`}>
        <section className="relative w-full max-w-md overflow-hidden rounded-lg border border-border bg-surface p-7 shadow-[0_12px_32px_rgb(20_25_35/8%)]">
          {/* 브랜드 심볼의 골드 관계선을 연상시키는 상단 정밀 라인 */}
          <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-accent via-draft-gold to-accent/70" aria-hidden />
          {loginReturnHref ? <AuthLoginReturnLink href={loginReturnHref} /> : null}
          <div className={showCardBrand ? "flex items-start gap-3.5" : ""}>
            {showCardBrand ? (
              <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-lg border border-border-subtle bg-background">
                <BrandLogo className="shrink-0" imageClassName="size-10" showWordmark={false} priority />
              </span>
            ) : null}
            <div>
              {showCardBrand && showCardBrandLabel ? (
                <p className="text-sm font-bold tracking-[-0.01em] text-text-muted">Web ERD</p>
              ) : null}
              <h1 className={showCardBrand && showCardBrandLabel ? "mt-0.5 text-xl font-bold tracking-[-0.02em]" : "text-xl font-bold tracking-[-0.02em]"}>
                {title}
              </h1>
              {showDescription ? <p className="mt-1.5 text-sm leading-6 text-text-secondary">{description}</p> : null}
            </div>
          </div>

          {children}
        </section>
      </div>
    </main>
  );
}
