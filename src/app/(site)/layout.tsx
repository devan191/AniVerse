import { Suspense, type ReactNode } from "react";
import { EarlyFilters } from "@/components/early-filters";
import { Going } from "@/components/going";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader, TabBar } from "@/components/site-header";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-ink focus:px-4 focus:py-3 focus:text-stage">
        Skip to content
      </a>
      <EarlyFilters />
      <Suspense><Going /></Suspense>
      <SiteHeader />
      <main id="main" tabIndex={-1} className="outline-none">{children}</main>
      <SiteFooter />
      <TabBar />
    </>
  );
}
