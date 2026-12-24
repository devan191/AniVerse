"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Slide } from "@/lib/catalog";
import { compact, episodeCount, typeName } from "@/lib/format";
import { coverSet, lit, mediaUrl, posterSet } from "@/lib/media";
import { IntentLink } from "./intent-link";
import { Star } from "./score";
import { TrailerButton } from "./trailer-button";

/**
 * The opening carousel. The page below is passed in as children, so the light
 * from the current artwork falls on it too.
 *
 * The countdown is the CSS animation on the current thumbnail: when it ends,
 * the next title shows, seven seconds later. Pausing the animation pauses the
 * carousel. That happens while someone points at a button or uses the keyboard
 * here, but not while the pointer merely rests on the picture: it fills most of
 * the screen, so the carousel would hardly ever move. People who prefer less
 * motion have no animation, so nothing moves by itself.
 */
export function Hero({ slides, children }: { slides: Slide[]; children: ReactNode }) {
  const [index, setIndex] = useState(0);
  const [moved, setMoved] = useState(false);
  const [paused, setPaused] = useState(false);
  const [away, setAway] = useState(false);
  const [settled, setSettled] = useState(false);
  const region = useRef<HTMLElement>(null);
  const touch = useRef<number | null>(null);
  const current = slides[index]!;

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setAway(!entry?.isIntersecting), { threshold: 0.4 });
    observer.observe(region.current!);
    return () => observer.disconnect();
  }, []);

  // The next picture waits until everything visible has arrived.
  useEffect(() => {
    const settle = () => setSettled(true);
    if (document.readyState === "complete") setTimeout(settle);
    else addEventListener("load", settle, { once: true });
    return () => removeEventListener("load", settle);
  }, []);

  const show = (next: number) => {
    setMoved(true);
    setIndex((next + slides.length) % slides.length);
  };

  return (
    <div className="relative isolate" data-lit style={{ ...lit(current.color), transition: "--h 1.1s linear, --c 1.1s linear" } as CSSProperties}>
      <div className="spill" aria-hidden />
      <section
        ref={region}
        aria-roledescription="carousel"
        aria-label="Featured anime"
        className={`group/hero relative -mt-18 h-[min(92svh,58rem)] min-h-[36rem] overflow-hidden ${moved ? "" : "hero-first"}`}
        onTouchStart={(event) => { touch.current = event.touches[0]!.clientX; }}
        onTouchEnd={(event) => {
          const distance = event.changedTouches[0]!.clientX - (touch.current ?? 0);
          if (Math.abs(distance) > 60) show(index + (distance < 0 ? 1 : -1));
        }}
      >
        {slides.map((slide, i) => {
          const on = i === index;
          // Fetch only what is on screen and what comes next.
          const near = on || (settled && i === (index + 1) % slides.length);
          return (
            <div
              key={slide.slug}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${slides.length}`}
              data-on={on}
              data-lit
              style={lit(slide.color)}
              className="hero-slide absolute inset-0"
            >
              <Art slide={slide} load={near} first={i === 0} />
              <div className="scrim absolute inset-0" aria-hidden />
              <div className="page absolute inset-x-0 bottom-0 pb-24 md:pb-38">
                <div className="hero-copy max-w-[46rem]">
                  {i === 0
                    ? <h1 className="title-type text-[clamp(2.3rem,5.6vw,5rem)]"><IntentLink href={`/title/${slide.slug}`}>{slide.name ?? slide.title}</IntentLink></h1>
                    : <h2 className="title-type text-[clamp(2.3rem,5.6vw,5rem)]"><IntentLink href={`/title/${slide.slug}`}>{slide.name ?? slide.title}</IntentLink></h2>}
                  <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 font-bold">
                    {slide.score && (
                      <span className="inline-flex items-center gap-1.5 text-lg tabular-nums">
                        <Star className="size-5" /><span className="sr-only">Rated </span>{slide.score.toFixed(1)}
                        <span className="text-sm font-normal text-ink/80">{compact(slide.votes)} ratings</span>
                      </span>
                    )}
                    {/ Season \d+$/.test(slide.title) && slide.name && <span>{slide.title.match(/Season \d+$/)![0]}</span>}
                    <span className="text-tint">{slide.genres.slice(0, 3).join(", ")}</span>
                    <span>{slide.status === "ONGOING" ? "Airing now" : slide.year}</span>
                    <span>{slide.type === "MOVIE" || !slide.episodes ? typeName(slide.type) : episodeCount(slide.episodes)}</span>
                  </p>
                  <p className="mt-4 line-clamp-3 max-w-[60ch] text-[1.05rem] text-ink/85">{slide.blurb}</p>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <IntentLink href={`/title/${slide.slug}`} className="button button-main">Explore</IntentLink>
                    {slide.trailer && <TrailerButton id={slide.trailer} title={slide.title} />}
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        <div className="page absolute inset-x-0 bottom-6 flex items-end gap-4">
          <ol className="flex min-w-0 grow gap-2 md:grow-0 md:gap-3">
            {slides.map((slide, i) => {
              const on = i === index;
              return (
                <li key={slide.slug} className="min-w-0 grow md:grow-0">
                  <button
                    type="button"
                    aria-label={`Show ${slide.name ?? slide.title}`}
                    aria-current={on || undefined}
                    onClick={() => show(i)}
                    className={`block w-full overflow-hidden rounded-lg text-left transition-[opacity,scale] duration-300 md:w-16 ${on ? "" : "opacity-55 hover:opacity-100"}`}
                  >
                    { }
                    <img src={mediaUrl(slide.poster[0])} alt="" width={284} height={402} loading="lazy" decoding="async" className="hidden aspect-[5/7] w-full object-cover md:block" />
                    <span className="block py-4 md:p-0">
                      <span className="block h-1 overflow-hidden bg-white/30">
                        {on && (
                          <span
                            key={index}
                            onAnimationEnd={() => show(index + 1)}
                            className="block h-full origin-left animate-[fill_7s_linear_both] bg-ink group-has-[.button:hover]/hero:[animation-play-state:paused] group-has-focus-visible/hero:[animation-play-state:paused]"
                            style={paused || away || !settled ? { animationPlayState: "paused" } : undefined}
                          />
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Start changing titles" : "Stop changing titles"}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-white/14 hover:bg-white/25"
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
              <path d={paused ? "M8 5v14l11-7z" : "M7 5h4v14H7zM13 5h4v14h-4z"} />
            </svg>
          </button>
        </div>
      </section>
      {children}
    </div>
  );
}

function Art({ slide, load, first }: { slide: Slide; load: boolean; first: boolean }) {
  // Once a picture has been shown, keep it.
  const [keep, setKeep] = useState(first);
  if (load && !keep) setKeep(true);
  if (!keep || !slide.cover) return null;
  return (
    <picture>
      {/* A tall screen would show only a sliver of the wide art, so it gets the poster's.
          Basic phones get the 390 px file, sharper ones the 550 px file. */}
      <source media="(max-width: 767px)" srcSet={posterSet(slide.poster)} sizes="54vw" />
      <img
        src={mediaUrl(slide.cover[0])}
        srcSet={coverSet(slide.cover)}
        sizes="200vw"
        alt=""
        width={3360}
        height={800}
        fetchPriority={first ? "high" : "low"}
        decoding="async"
        className="hero-art absolute inset-x-0 top-0 h-[82%] w-full object-cover object-top md:object-(--wide)"
        style={{ "--wide": `${slide.wide}% 50%` } as CSSProperties}
      />
    </picture>
  );
}
