"use client";

import { useEffect } from "react";

const HREF = "/fonts/japanese.css";

/**
 * Adds the heavy Japanese lettering once the page has been drawn. Until then
 * the visitor's own Japanese font stands in, so titles are readable at once.
 */
export function JapaneseFont() {
  useEffect(() => {
    if (document.querySelector(`link[href="${HREF}"]`)) return;
    const add = () => {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = HREF;
      document.head.append(link);
    };
    if (document.readyState === "complete") add();
    else addEventListener("load", add, { once: true });
    return () => removeEventListener("load", add);
  }, []);
  return null;
}
