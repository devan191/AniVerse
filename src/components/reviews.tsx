"use client";

import { useState } from "react";
import { deleteReview, saveReview, setHelpful } from "@/app/actions";
import type { Review } from "@/lib/community";
import { ago } from "@/lib/format";
import { Avatar, CommunityState, Spoiler, StarInput, useCommunity } from "./community";
import { HiddenNote, ReportButton } from "./report-button";
import { Star } from "./score";

export function Reviews({ critics, criticsUrl }: { critics: { title: string; url: string }[]; criticsUrl: string | null }) {
  const { data, name, busy, run } = useCommunity();
  const [writing, setWriting] = useState(false);
  const mine = data?.reviews.find((r) => r.mine);
  return (
    <section id="reviews" aria-labelledby="reviews-title" className="page">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 id="reviews-title" className="heading">Reviews {data && data.totals.reviews > 0 && <span className="font-normal text-soft">{data.totals.reviews}</span>}</h2>
        {data && !writing && (
          <button type="button" className="button button-main" onClick={() => (data.me ? setWriting(true) : void run(async () => ({ ok: true })))}>
            {mine ? "Edit my review" : "Write a review"}
          </button>
        )}
      </div>
      <CommunityState />
      {writing && <ReviewForm key={mine?.id ?? "new"} review={mine} onDone={() => setWriting(false)} />}
      {data && !data.reviews.length && !writing && <p className="mt-4 max-w-prose text-soft">Nobody has reviewed {name} here yet. Tell people whether it is worth their evening.</p>}
      {data && data.reviews.length > 0 && (
        <ul className="mt-6 grid gap-4 lg:grid-cols-2">
          {data.reviews.map((review) => (
            <li key={review.id} className="flex flex-col rounded-2xl bg-white/8 p-6">
              <div className="flex items-center gap-3">
                <Avatar name={review.author} />
                <p className="mr-auto min-w-0 leading-tight"><span className="block truncate font-bold">{review.author}</span><time dateTime={review.createdAt} className="text-sm text-soft">{ago(review.createdAt)}</time></p>
                <p className="flex items-center gap-1.5 text-xl font-black tabular-nums"><Star className="size-5" /><span className="sr-only">Gave it </span>{review.score}</p>
              </div>
              <h3 className="mt-4 text-lg leading-snug font-black">{review.title}</h3>
              {review.hidden && <HiddenNote />}
              <Spoiler on={review.spoiler && !review.mine}><Body text={review.body} /></Spoiler>
              <div className="mt-auto flex items-center gap-2 pt-4">
                {review.mine ? (
                  <button type="button" disabled={busy} onClick={() => { if (confirm("Delete your review? Your rating stays.")) void run(() => deleteReview(review.id)); }} className="min-h-10 text-sm text-soft underline underline-offset-4 hover:text-ink">Delete my review</button>
                ) : (
                  <>
                  <button type="button" disabled={busy} aria-pressed={review.voted} onClick={() => void run(() => setHelpful(review.id, !review.voted))} className="button button-quiet min-h-10 px-4 text-sm aria-pressed:bg-tint aria-pressed:text-black">
                    Helpful{review.helpful > 0 && <span className="tabular-nums">{review.helpful}</span>}
                  </button>
                  <ReportButton kind="review" id={review.id} author={review.author} className="min-h-10 rounded-full px-3 text-sm font-bold text-soft hover:bg-white/10 hover:text-ink" />
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {critics.length > 0 && (
        <div className="mt-8">
          <h3 className="font-black">Critics&apos; reviews at <a href={criticsUrl!} rel="noopener" className="underline decoration-white/30 underline-offset-4 hover:decoration-current">Anime News Network</a></h3>
          <ul className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {critics.map(({ title, url }) => (
              <li key={url}><a href={url} rel="noopener" className="flex h-full items-center justify-between gap-4 rounded-xl bg-white/8 px-4 py-3 font-bold transition-colors hover:bg-white/16">{title}<span className="shrink-0 text-sm font-normal text-soft">Read</span></a></li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function Body({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 420;
  return (
    <>
      <p className={`mt-2 whitespace-pre-line text-ink/90 ${long && !open ? "line-clamp-5" : ""}`}>{text}</p>
      {long && !open && <button type="button" onClick={() => setOpen(true)} className="mt-1 self-start font-bold text-tint">Read it all</button>}
    </>
  );
}

function ReviewForm({ review, onDone }: { review: Review | undefined; onDone: () => void }) {
  const { slug, name, data, busy, error, run } = useCommunity();
  const [score, setScore] = useState<number | null>(review?.score ?? data?.me?.score ?? null);
  const [missing, setMissing] = useState(false);
  return (
    <form
      className="mt-6 grid max-w-3xl gap-5 rounded-2xl bg-white/8 p-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (score === null) return setMissing(true);
        const form = new FormData(event.currentTarget);
        void run(() => saveReview({ slug, score, title: String(form.get("title")), body: String(form.get("body")), spoiler: form.has("spoiler") }), "review")
          .then((saved) => { if (saved) onDone(); });
      }}
    >
      <div>
        <p className="font-bold">Your rating of {name}</p>
        <div className="max-w-md"><StarInput name="review-rating" value={score} onChange={(next) => { setScore(next); setMissing(false); }} /></div>
        {missing && <p role="alert" className="text-sm text-alert">Pick a rating first.</p>}
      </div>
      <label className="grid gap-1.5 font-bold">Title
        <input name="title" required minLength={3} maxLength={120} defaultValue={review?.title} className="field" />
      </label>
      <label className="grid gap-1.5 font-bold">Review
        <textarea name="body" required minLength={40} maxLength={6000} rows={7} defaultValue={review?.body} className="field resize-y" aria-describedby="review-help" />
        <span id="review-help" className="text-sm font-normal text-soft">At least 40 characters.</span>
      </label>
      <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="spoiler" defaultChecked={review?.spoiler} className="size-5 accent-tint" />It gives away part of the story</label>
      {error?.form === "review" && <p role="alert" className="text-alert">{error.text}</p>}
      <div className="flex gap-3">
        <button disabled={busy} className="button button-main">{busy ? "Publishing" : "Publish review"}</button>
        <button type="button" onClick={onDone} className="button button-quiet">Cancel</button>
      </div>
    </form>
  );
}
