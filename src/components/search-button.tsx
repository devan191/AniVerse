"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

// The dialog's code is downloaded the first time someone reaches for search.
const load = () => import("./search-dialog");
const SearchDialog = dynamic(load, { ssr: false });

/** Opens search. Any element can also open it by sending an "open-search" event. */
export function SearchButton() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const show = () => setOpen(true);
    const onKey = (event: KeyboardEvent) => {
      const typing = (event.target as HTMLElement).closest("input, textarea, select, [contenteditable]");
      const shortcut = (event.key === "/" && !typing) || (event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey));
      if (!shortcut) return;
      event.preventDefault();
      show();
    };
    addEventListener("keydown", onKey);
    addEventListener("open-search", show);
    return () => {
      removeEventListener("keydown", onKey);
      removeEventListener("open-search", show);
    };
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        onPointerEnter={() => void load()}
        onFocus={() => void load()}
        className="flex min-h-11 items-center gap-2 rounded-full px-3 font-bold text-ink/85 hover:bg-white/12 hover:text-ink sm:px-4"
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden>
          <circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L21 21" />
        </svg>
        <span className="max-sm:sr-only">Search</span>
      </button>
      {open && <SearchDialog onClose={() => setOpen(false)} />}
    </>
  );
}
