"use client";

import { useRouter } from "next/navigation";
import { useRef, type MouseEvent, type ReactNode, type SyntheticEvent } from "react";

const linkIn = (event: SyntheticEvent) => (event.target as Element).closest<HTMLAnchorElement>("a[href^='/']");

/**
 * Gives plain links inside it fast navigation, and preloads a page when its
 * link is pointed at or focused. One listener serves the whole list, so a
 * grid of posters adds almost nothing to the page's start-up work.
 */
export function LinkZone({ children, className }: { children: ReactNode; className?: string }) {
  const router = useRouter();
  const asked = useRef(new Set<string>());

  const prepare = (event: SyntheticEvent) => {
    const href = linkIn(event)?.getAttribute("href");
    if (!href || asked.current.has(href)) return;
    asked.current.add(href);
    router.prefetch(href);
  };
  const go = (event: MouseEvent) => {
    const href = linkIn(event)?.getAttribute("href");
    // Leave "open in new tab" and similar to the browser.
    const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0;
    if (!href || modified || event.defaultPrevented) return;
    event.preventDefault();
    router.push(href);
  };

  return (
    <div className={className} onClick={go} onPointerOver={prepare} onFocus={prepare} onTouchStart={prepare}>
      {children}
    </div>
  );
}
