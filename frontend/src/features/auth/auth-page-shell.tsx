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
    <main className="min-h-screen bg-background text-text-primary">
      {showTopHeader ? (
        <header className="fixed inset-x-0 top-0 z-40 border-b border-border-subtle bg-surface/92 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-3 px-4 sm:px-6">
            <Link className="inline-flex shrink-0 items-center gap-2" href="/intro" aria-label="Web ERD 소개">
              <BrandLogo className="shrink-0" imageClassName="size-9" showWordmark={false} priority variant="header" />
              <span className="text-base font-black text-text-primary">Web ERD</span>
            </Link>
          </div>
        </header>
      ) : null}
      <div className={`flex min-h-screen items-center justify-center px-4 py-10 ${showTopHeader ? "pt-24" : ""}`}>
      <section className="w-full max-w-md rounded-lg border border-border-subtle bg-surface p-6 shadow-sm">
        {loginReturnHref ? <AuthLoginReturnLink href={loginReturnHref} /> : null}
        <div className={showCardBrand ? "flex items-start gap-3" : ""}>
          {showCardBrand ? <BrandLogo className="shrink-0" imageClassName="size-12" showWordmark={false} priority /> : null}
          <div>
            {showCardBrand && showCardBrandLabel ? <p className="text-base font-black text-text-primary">Web ERD</p> : null}
            <h1 className={showCardBrand && showCardBrandLabel ? "mt-1 text-xl font-bold" : "text-xl font-bold"}>
              {title}
            </h1>
            {showDescription ? <p className="mt-1 text-sm text-text-secondary">{description}</p> : null}
          </div>
        </div>

        {children}
      </section>
      </div>
    </main>
  );
}
