"use client";

import { useEffect } from "react";

const EMPTY = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

function clear(picture: HTMLImageElement) {
  if (picture.src === EMPTY) return;
  picture.parentElement?.querySelectorAll(":scope > source").forEach((source) => source.remove());
  picture.removeAttribute("srcset");
  picture.removeAttribute("sizes");
  picture.src = EMPTY;
}

/** A picture that cannot be loaded leaves the title's own colour in its place, not the browser's broken-picture sign. */
export function BrokenPictures() {
  useEffect(() => {
    const failed = ({ target }: Event) => { if (target instanceof HTMLImageElement) clear(target); };
    // Those that failed before this code arrived.
    for (const picture of document.images) if (picture.currentSrc && picture.complete && !picture.naturalWidth) clear(picture);
    document.addEventListener("error", failed, true);
    return () => document.removeEventListener("error", failed, true);
  }, []);
  return null;
}
