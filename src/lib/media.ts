import type { CSSProperties } from "react";
import type { Anime, Color } from "./types";

/**
 * Artwork comes from Kitsu. We keep only links to it, in one place, so moving to
 * another source later means changing this file. On Vercel, next.config.ts sends
 * it through /art, where copies are kept near each visitor.
 */
export const KITSU = "https://media.kitsu.app";
export const MEDIA_HOST = process.env.ART ?? KITSU;
export const mediaUrl = (path: string) => `${MEDIA_HOST}/${path}`;

/** A poster for lists, 160 pixels wide. Kitsu's smallest is 284 and five times the size, so /art makes this one. */
export const thumbUrl = (path: string) => (MEDIA_HOST === KITSU ? mediaUrl(path) : `${mediaUrl(path)}?w=160`);

export const posterSet = ([small, medium, large]: Anime["poster"]) =>
  `${MEDIA_HOST === KITSU ? "" : `${thumbUrl(small)} 160w, `}${mediaUrl(small)} 284w, ${mediaUrl(medium)} 390w, ${mediaUrl(large)} 550w`;
export const coverSet = ([small, large]: NonNullable<Anime["cover"]>) =>
  `${mediaUrl(small)} 1680w, ${mediaUrl(large)} 3360w`;

/** Lights an element, and everything in it, with a title's own colour. */
export const lit = (color: Color | null) =>
  ({ "--h": color?.[0] ?? 260, "--c": color?.[1] ?? 0.03 }) as CSSProperties;
