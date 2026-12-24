"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/** A thin light along the top while the next page is on its way, so a click is always answered. */
export function Going() {
  const here = `${usePathname()}?${useSearchParams()}`;
  const [from, setFrom] = useState<string | null>(null);

  useEffect(() => {
    let giveUp: ReturnType<typeof setTimeout>;
    const clicked = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.("a");
      if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (link.target === "_blank" || link.hasAttribute("download") || link.origin !== location.origin) return;
      if (link.pathname === location.pathname && link.search === location.search) return;
      setFrom(here);
      clearTimeout(giveUp);
      giveUp = setTimeout(() => setFrom(null), 15_000);
    };
    document.addEventListener("click", clicked, true);
    return () => { document.removeEventListener("click", clicked, true); clearTimeout(giveUp); };
  }, [here]);

  return from === here ? <div aria-hidden className="going" /> : null;
}
