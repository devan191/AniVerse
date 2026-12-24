"use client";

import { useEffect, useRef } from "react";

/** Plays an official trailer in YouTube's own player, in its no-cookie mode. */
export default function TrailerDialog({ id, title, onClose }: { id: string; title: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
    // Otherwise focus lands in YouTube's frame, which keeps Escape to itself.
    close.current?.focus();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={`${title} trailer`}
      onClose={onClose}
      onClick={(event) => { if (event.target === dialog.current) dialog.current.close(); }}
      className="m-auto w-[min(100%-1.5rem,72rem,140svh)] max-w-none overflow-hidden rounded-2xl bg-panel p-0 text-ink shadow-2xl backdrop:bg-black/80"
    >
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`}
        title={`${title} trailer`}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        className="aspect-video w-full bg-black"
      />
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 py-2 pr-3 pl-5">
        <p className="mr-auto font-bold">{title}</p>
        <a href={`https://www.youtube.com/watch?v=${encodeURIComponent(id)}`} rel="noopener" className="py-2 text-soft underline underline-offset-4 hover:text-ink">Open on YouTube</a>
        <button ref={close} type="button" onClick={() => dialog.current?.close()} className="min-h-11 rounded-full px-4 font-bold hover:bg-white/12">Close</button>
      </div>
    </dialog>
  );
}
