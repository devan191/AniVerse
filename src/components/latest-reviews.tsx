"use client";

import { useEffect, useRef, useState } from "react";
import type { LatestReview } from "@/lib/community";
import { lit } from "@/lib/media";
import type { Color } from "@/lib/types";
import { Star } from "./score";
import { Shelf } from "./shelf";

type Item = LatestReview & { animeTitle: string; poster: string; color: Color | null };

/** New reviews from members, fetched as the reader gets near them. */
export function LatestReviews() {
  const marker = useRef<HTMLDivElement>(null);
  const [reviews, setReviews] = useState<Item[]>([]);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      fetch("/api/reviews/latest").then((r) => (r.ok ? r.json() : [])).then(setReviews, () => {});
    }, { rootMargin: "900px" });
    observer.observe(marker.current!);
    return () => observer.disconnect();
  }, []);
  if (!reviews.length) return <div ref={marker} className="-mt-12" />;
  return (
    <Shelf id="latest-reviews" title="Fresh from the reviews" column="clamp(17rem, 27vw, 26rem)">
      {reviews.map((review) => (
        <li key={review.id} data-lit style={lit(review.color)}>
          <a href={`/title/${review.anime}#reviews`} className="flex h-full gap-4 rounded-2xl bg-(--deep) p-4 transition-colors hover:bg-glow">
            { }
            <img src={review.poster} alt="" width={284} height={402} loading="lazy" className="aspect-[5/7] w-24 shrink-0 self-start rounded-lg object-cover" />
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 font-black"><Star />{review.score}<span className="truncate text-sm font-bold text-tint">{review.animeTitle}</span></span>
              <span className="mt-1 line-clamp-2 leading-snug font-bold">{review.title}</span>
              <span className="mt-1 line-clamp-3 text-sm text-ink/80">{review.body}</span>
              <span className="mt-1 block text-sm text-soft">{review.author}</span>
            </span>
          </a>
        </li>
      ))}
    </Shelf>
  );
}
