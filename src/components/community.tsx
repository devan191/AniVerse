"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { saveRating, setListStatus, type Result } from "@/app/actions";
import type { Community, ListStatus } from "@/lib/community";
import { rememberViewer, useViewer } from "@/lib/viewer";
import { ScoreRow } from "./score-row";

type Context = {
  slug: string;
  name: string;
  data: Community | null;
  failed: boolean;
  busy: boolean;
  /** What went wrong last, and the form it belongs to. */
  error: { text: string; form: string | undefined } | null;
  /** Saves something, then shows the new state. Asks visitors to sign in. Name the form that shows its own errors. */
  run: (work: () => Promise<Result>, form?: string) => Promise<boolean>;
  showMore: () => void;
  retry: () => void;
};
const CommunityContext = createContext<Context | null>(null);
export const useCommunity = () => useContext(CommunityContext)!;

/**
 * Loads what people said about an anime after its page has been drawn. The
 * page itself stays a static file that a CDN can serve.
 */
export function CommunityProvider({ slug, name, children }: { slug: string; name: string; children: ReactNode }) {
  const viewer = useViewer();
  const router = useRouter();
  const path = usePathname();
  const [data, setData] = useState<Community | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Context["error"]>(null);
  const [limit, setLimit] = useState(20);
  const signedIn = viewer !== null;

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch(`/api/anime/${slug}/community?limit=${limit}${signedIn ? "&me=1" : ""}`, { signal });
      if (!response.ok) throw new Error(String(response.status));
      const next = (await response.json()) as Community;
      setData(next);
      setFailed(false);
      // The session ended somewhere else, so stop showing them as signed in.
      if (signedIn && !next.me) rememberViewer(null);
    } catch {
      if (!signal?.aborted) setFailed(true);
    }
  }, [slug, limit, signedIn]);

  useEffect(() => {
    const request = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the reply arrives
    void load(request.signal);
    return () => request.abort();
  }, [load]);

  const value = useMemo<Context>(() => ({
    slug, name, data, failed, busy, error,
    async run(work, form) {
      if (!signedIn) {
        router.push(`/sign-in?next=${encodeURIComponent(path)}`);
        return false;
      }
      setBusy(true);
      setError(null);
      try {
        const result = await work();
        if (!result.ok) {
          setError({ text: result.error, form });
          if (result.signIn) rememberViewer(null);
          return false;
        }
        await load();
        return true;
      } catch {
        setError({ text: "That was not saved. Check your connection and try again.", form });
        return false;
      } finally {
        setBusy(false);
      }
    },
    showMore: () => setLimit((n) => Math.min(100, n + 20)),
    retry: () => void load(),
  }), [slug, name, data, failed, busy, error, signedIn, router, path, load]);

  return (
    <CommunityContext value={value}>
      {children}
      {/* Likes, lists and deletions have no form of their own to show an error in. */}
      {error && !error.form && <p role="alert" className="fixed inset-x-4 bottom-20 z-40 mx-auto w-fit rounded-xl bg-raised px-5 py-3 font-bold text-alert shadow-2xl md:bottom-6">{error.text}</p>}
    </CommunityContext>
  );
}

const STATUSES: [ListStatus, string][] = [["planned", "Plan to watch"], ["watching", "Watching"], ["watched", "Watched"], ["dropped", "Dropped"]];

export function ListPicker() {
  const { slug, data, busy, run } = useCommunity();
  // Shows the choice at once, while it is being saved.
  const [chosen, setChosen] = useState<string | null>(null);
  const status = chosen ?? data?.me?.status ?? "";
  return (
    <label className={`button relative pr-11 ${status ? "bg-tint text-black" : "button-quiet"} has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ink`}>
      <span className="sr-only">My list</span>
      <select
        value={status}
        disabled={busy}
        onChange={(event) => { const next = event.target.value || null; setChosen(event.target.value); void run(() => setListStatus(slug, next)).finally(() => setChosen(null)); }}
        className="absolute inset-0 cursor-pointer appearance-none rounded-full bg-transparent pr-11 pl-6 font-bold outline-none [&>option]:bg-panel [&>option]:text-ink"
      >
        <option value="">{status ? "Remove from my list" : "Add to my list"}</option>
        {STATUSES.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
      </select>
      <span className="invisible" aria-hidden>{STATUSES.find(([value]) => value === status)?.[1] ?? "Add to my list"}</span>
      <svg viewBox="0 0 24 24" className="pointer-events-none absolute right-4 size-5" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M6 9l6 6 6-6" /></svg>
    </label>
  );
}

const WORDS = ["Appalling", "Horrible", "Very bad", "Bad", "Average", "Fine", "Good", "Very good", "Great", "Masterpiece"];

/** Ten stars. Works as one radio group, so arrow keys move through it. */
export function StarInput({ value, onChange, name, disabled }: { value: number | null; onChange: (score: number) => void; name: string; disabled?: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? value ?? 0;
  return (
    <fieldset disabled={disabled}>
      <legend className="sr-only">Rating out of 10</legend>
      <div className="-mx-1 flex" onPointerLeave={() => setHover(null)}>
        {WORDS.map((word, i) => (
          <label key={word} onPointerEnter={(event) => { if (event.pointerType === "mouse") setHover(i + 1); }} className="grow cursor-pointer rounded px-px py-2 has-focus-visible:outline-3 has-focus-visible:outline-ink">
            <input type="radio" name={name} value={i + 1} checked={value === i + 1} onChange={() => onChange(i + 1)} className="sr-only" aria-label={`${i + 1}, ${word}`} />
            <svg viewBox="0 0 24 24" className={`w-full max-w-9 transition-[scale,color] duration-150 ${i < shown ? "text-star" : "text-white/22"} ${hover === i + 1 ? "scale-125" : ""}`} fill="currentColor" aria-hidden>
              <path d="M12 2.2l3 6.3 6.9.9-5 4.8 1.2 6.8L12 17.7 5.9 21l1.2-6.8-5-4.8 6.9-.9z" />
            </svg>
          </label>
        ))}
      </div>
      <p className="mt-1 h-6 text-soft" aria-hidden>{shown ? <><span className="font-black text-ink">{shown}</span> {WORDS[shown - 1]}</> : "Pick a star"}</p>
    </fieldset>
  );
}

export function RateStars() {
  const { slug, data, busy, error, run } = useCommunity();
  const [picked, setPicked] = useState<number | null>(null);
  const score = picked ?? data?.me?.score ?? null;
  const rate = (next: number) => { setPicked(next); void run(() => saveRating(slug, next), "rating").finally(() => setPicked(null)); };
  return (
    <div className="mt-3">
      <StarInput name="quick-rating" value={score} disabled={busy} onChange={rate} />
      {score !== null && <button type="button" disabled={busy} onClick={() => void run(() => saveRating(slug, null), "rating")} className="mt-1 text-sm text-soft underline underline-offset-4 hover:text-ink">Remove rating</button>}
      {error?.form === "rating" && <p role="alert" className="mt-2 text-sm text-alert">{error.text}</p>}
    </div>
  );
}

/** What AniVerse's own members gave it: the first line of the score board. */
export function MemberScore() {
  const { data } = useCommunity();
  const votes = data?.rating.counts.reduce((a, b) => a + b, 0) ?? 0;
  return <ScoreRow site="AniVerse" value={data?.rating.average ?? null} note={!data ? "Loading" : votes ? `${votes.toLocaleString("en")} ${votes === 1 ? "member" : "members"}` : "Nobody has rated it here yet"} />;
}

/** Text that gives something away stays covered until the reader asks for it. */
export function Spoiler({ on, children }: { on: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  if (!on || open) return children;
  return <button type="button" onClick={() => setOpen(true)} className="button button-quiet mt-3 min-h-11">Contains spoilers. Show it</button>;
}

export function Avatar({ name, className = "size-10" }: { name: string; className?: string }) {
  let hue = 0;
  for (const letter of name) hue = (hue * 31 + letter.codePointAt(0)!) % 360;
  return <span aria-hidden className={`${className} grid shrink-0 place-items-center rounded-full font-black text-black`} style={{ background: `oklch(0.8 0.12 ${hue})` }}>{[...name][0]?.toUpperCase()}</span>;
}

/** What to show while the community part loads, or when it cannot. */
export function CommunityState() {
  const { data, failed, retry } = useCommunity();
  if (data) return null;
  if (!failed) return <p role="status" className="mt-6 text-soft">Loading</p>;
  return (
    <p role="alert" className="mt-6 text-soft">
      This part did not load. <button type="button" onClick={retry} className="font-bold text-ink underline underline-offset-4">Try again</button>
    </p>
  );
}
