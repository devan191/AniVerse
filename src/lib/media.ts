import type { CSSProperties } from "react";
import type { Anime, Color } from "./types";

/**
 * Artwork is loaded from Kitsu's servers. We keep only links to it, in one
 * place, so moving to another source later means changing this file.
 */
export const MEDIA_HOST = "https://media.kitsu.app";
export const mediaUrl = (path: string) => `${MEDIA_HOST}/${path}`;

export const posterSet = ([small, medium, large]: Anime["poster"]) =>
  `${mediaUrl(small)} 284w, ${mediaUrl(medium)} 390w, ${mediaUrl(large)} 550w`;
export const coverSet = ([small, large]: NonNullable<Anime["cover"]>) =>
  `${mediaUrl(small)} 1680w, ${mediaUrl(large)} 3360w`;

/** Lights an element, and everything in it, with a title's own colour. */
export const lit = (color: Color | null) =>
  ({ "--h": color?.[0] ?? 260, "--c": color?.[1] ?? 0.03 }) as CSSProperties;
