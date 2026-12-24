import { mediaUrl, posterSet } from "@/lib/media";
import type { Anime } from "@/lib/types";

type Props = { title: Pick<Anime, "poster" | "title">; sizes: string; priority?: boolean; alt?: string; className?: string };

/** Official key art, in the smallest size that is sharp at the width shown. */
export function Poster({ title, sizes, priority, alt = "", className }: Props) {
  return (
    // Artwork already comes in several sizes, so next/image would only add cost.
     
    <img
      src={mediaUrl(title.poster[1])}
      srcSet={posterSet(title.poster)}
      sizes={sizes}
      alt={alt}
      width={550}
      height={780}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "low"}
      decoding="async"
      className={className}
    />
  );
}
