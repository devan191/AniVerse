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

/** What /art passes on. Kitsu files older pictures under "episodes" and "characters", newer ones under "episode" and "character". */
export const isPicture = (path: string) => /^(anime|characters?|episodes?)\/[\w./-]+\.(jpe?g?|png|webp|gif)$/i.test(path) && !path.includes("..");

/** Smaller sizes made by /art, because Kitsu's own are far larger than lists, cast and episodes need. */
export const WIDTHS = { list: 160, person: 360, episode: 640 } as const;
export const sizedUrl = (path: string, use: keyof typeof WIDTHS) => (MEDIA_HOST === KITSU ? mediaUrl(path) : `${mediaUrl(path)}?w=${WIDTHS[use]}`);

export const posterSet = ([small, medium, large]: Anime["poster"]) =>
  `${MEDIA_HOST === KITSU ? "" : `${sizedUrl(small, "list")} 160w, `}${mediaUrl(small)} 284w, ${mediaUrl(medium)} 390w, ${mediaUrl(large)} 550w`;
export const coverSet = ([small, large]: NonNullable<Anime["cover"]>) =>
  `${mediaUrl(small)} 1680w, ${mediaUrl(large)} 3360w`;

/** Lights an element, and everything in it, with a title's own colour. */
export const lit = (color: Color | null) =>
  ({ "--h": color?.[0] ?? 260, "--c": color?.[1] ?? 0.03 }) as CSSProperties;
