import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Decide, Restore, Unblock } from "@/components/moderation-list";
import { getSessionUser, isModerator } from "@/lib/auth";
import { ago } from "@/lib/format";
import { getModeration, type Writing } from "@/lib/moderation";

export const metadata: Metadata = { title: "Moderation", robots: { index: false } };

const REASONS = { spam: "spam", abuse: "abuse", spoiler: "unmarked spoiler", other: "another reason" };

export default async function Moderation() {
  // Everyone else sees the same page as for any address that does not exist.
  if (!isModerator(await getSessionUser())) notFound();
  const { waiting, hidden, blocked } = await getModeration();
  return (
    <div className="page max-w-4xl pt-8">
      <h1 className="title-type text-[clamp(2rem,4vw,3.2rem)]">Moderation</h1>
      <Part title="Waiting for you" empty="Nothing has been reported.">
        {waiting.map((item) => (
          <Item key={item.id} item={item} note={`${item.reasons.map((r) => `${r.count} for ${REASONS[r.reason]}`).join(", ")}, first reported ${ago(item.since)}${item.hidden ? ". Hidden until you decide" : ""}`}>
            <Decide kind={item.kind} id={item.id} authorId={item.authorId} author={item.author} blocked={item.blocked} />
          </Item>
        ))}
      </Part>
      <Part title="Hidden" empty="Nothing is hidden.">
        {hidden.map((item) => <Item key={item.id} item={item}><Restore kind={item.kind} id={item.id} /></Item>)}
      </Part>
      <Part title="People who cannot post" empty="Nobody is blocked.">
        {blocked.map(({ id, name }) => <li key={id} className="rounded-2xl bg-white/8 p-5"><p className="font-bold">{name}</p><Unblock id={id} /></li>)}
      </Part>
    </div>
  );
}

function Part({ title, empty, children }: { title: string; empty: string; children: ReactNode[] }) {
  return (
    <section aria-label={title} className="mt-10">
      <h2 className="heading">{title}</h2>
      {children.length ? <ul className="mt-4 grid gap-3">{children}</ul> : <p className="mt-2 text-soft">{empty}</p>}
    </section>
  );
}

function Item({ item, note, children }: { item: Writing; note?: string; children: ReactNode }) {
  return (
    <li className="rounded-2xl bg-white/8 p-5">
      <p className="text-sm text-soft">
        {item.kind === "review" ? "Review" : "Comment"} by <span className="font-bold text-ink">{item.author}</span>{item.blocked && " (blocked)"} on <Link href={`/title/${item.anime}`} prefetch={false} className="font-bold text-ink underline underline-offset-4">{item.animeTitle}</Link>
      </p>
      {note && <p className="mt-1 text-sm font-bold text-star">{note}</p>}
      {item.title && <p className="mt-3 font-black">{item.title}</p>}
      <p className="mt-2 max-h-60 overflow-y-auto whitespace-pre-line wrap-anywhere">{item.body}</p>
      {children}
    </li>
  );
}
