"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { LinkZone } from "./link-zone";

type Props = { id: string; title: string; note?: string; more?: { href: string; label: string }; column?: string; plain?: boolean; children: ReactNode };

/**
 * A row that slides sideways: by touch, trackpad, keyboard or its arrows.
 * "plain" rows hold no links, so the row itself takes focus for arrow keys.
 */
export function Shelf({ id, title, note, more, column, plain, children }: Props) {
  const row = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  useEffect(() => {
    const list = row.current;
    if (!list) return;
    const check = () => setEdge({ start: list.scrollLeft < 8, end: list.scrollLeft + list.clientWidth > list.scrollWidth - 8 });
    const size = new ResizeObserver(check);
    size.observe(list);
    list.addEventListener("scroll", check, { passive: true });
    return () => { size.disconnect(); list.removeEventListener("scroll", check); };
  }, []);

  const slide = (way: 1 | -1) => row.current?.scrollBy({ left: way * row.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <section aria-labelledby={id}>
      <div className="page mb-4 flex items-end gap-x-6">
        <div className="mr-auto">
          <h2 id={id} className="heading">{title}</h2>
          {note && <p className="mt-1 text-soft">{note}</p>}
        </div>
        {more && <Link href={more.href} prefetch={false} className="py-2 font-bold whitespace-nowrap text-soft hover:text-ink">{more.label}</Link>}
        <div className={`hidden gap-2 md:flex ${edge.start && edge.end ? "invisible" : ""}`}>
          <Arrow label={`Slide ${title} back`} disabled={edge.start} onClick={() => slide(-1)} path="M15 5l-7 7 7 7" />
          <Arrow label={`Slide ${title} forward`} disabled={edge.end} onClick={() => slide(1)} path="M9 5l7 7-7 7" />
        </div>
      </div>
      <LinkZone>
        <ul ref={row} tabIndex={plain ? 0 : undefined} aria-labelledby={plain ? id : undefined} className="shelf" style={column ? ({ "--col": column } as React.CSSProperties) : undefined}>{children}</ul>
      </LinkZone>
    </section>
  );
}

function Arrow({ label, disabled, onClick, path }: { label: string; disabled: boolean; onClick: () => void; path: string }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className="grid size-10 place-items-center rounded-full bg-white/12 transition-colors hover:bg-white/25 disabled:opacity-35 disabled:hover:bg-white/12">
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={path} /></svg>
    </button>
  );
}
