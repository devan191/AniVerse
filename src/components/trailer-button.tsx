"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

// YouTube's player is large, so nothing of it loads until someone asks.
const TrailerDialog = dynamic(() => import("./trailer-dialog"), { ssr: false });

export function TrailerButton({ id, title, className = "button button-quiet" }: { id: string; title: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden><path d="M7 4v16l13-8z" /></svg>
        Trailer
      </button>
      {open && <TrailerDialog id={id} title={title} onClose={() => setOpen(false)} />}
    </>
  );
}
