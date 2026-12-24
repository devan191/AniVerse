"use client";

import { useEffect } from "react";

/**
 * Tilts whichever title card is under the pointer and moves its sheen. One
 * listener serves the whole site, and it only sets CSS variables, so a page
 * with hundreds of cards costs the same as a page with one.
 */
export function CardLight() {
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) return;
    let card: HTMLElement | null = null;
    let frame = 0;
    const reset = () => {
      for (const name of ["--rx", "--ry", "--px", "--py"]) card?.style.removeProperty(name);
      card = null;
    };
    const move = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next = (event.target as Element | null)?.closest?.<HTMLElement>(".card") ?? null;
        if (next !== card) { reset(); card = next; }
        const box = card?.querySelector(".card-art")?.getBoundingClientRect();
        if (!card || !box) return;
        const x = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
        const y = Math.min(1, Math.max(0, (event.clientY - box.top) / box.height));
        card.style.setProperty("--ry", `${(x - 0.5) * 16}deg`);
        card.style.setProperty("--rx", `${(0.5 - y) * 12}deg`);
        card.style.setProperty("--px", `${x * 100}%`);
        card.style.setProperty("--py", `${y * 100}%`);
      });
    };
    document.addEventListener("pointermove", move, { passive: true });
    return () => { cancelAnimationFrame(frame); document.removeEventListener("pointermove", move); };
  }, []);
  return null;
}
