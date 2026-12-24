"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { reportWriting } from "@/app/actions";
import { useCommunity } from "./community";

const REASONS = [["spam", "Spam or advertising"], ["abuse", "Hateful, abusive or threatening"], ["spoiler", "A spoiler that is not marked"], ["other", "Breaks the rules in another way"]] as const;

export function ReportButton({ kind, id, author, className }: { kind: "review" | "comment"; id: string; author: string; className: string }) {
  const { data, busy, error, run } = useCommunity();
  const dialog = useRef<HTMLDialogElement>(null);
  const [sent, setSent] = useState(false);
  if (sent) return <span role="status" className="px-3 py-2 text-sm text-soft">Reported. A moderator will look at it.</span>;
  return (
    <>
      <button type="button" onClick={() => (data?.me ? dialog.current?.showModal() : void run(async () => ({ ok: true })))} className={className}>Report</button>
      <dialog
        ref={dialog}
        aria-label={`Report this ${kind}`}
        onClick={(event) => { if (event.target === dialog.current) dialog.current.close(); }}
        className="m-auto w-[min(100%-2rem,26rem)] rounded-2xl bg-panel p-0 text-ink backdrop:bg-black/80"
      >
        <form
          className="p-6"
          onSubmit={(event) => {
            event.preventDefault();
            const reason = String(new FormData(event.currentTarget).get("reason"));
            void run(() => reportWriting({ kind, id, reason }), `report-${id}`).then((saved) => { if (saved) { dialog.current?.close(); setSent(true); } });
          }}
        >
          <h3 className="text-xl font-black">Report this {kind}</h3>
          <p className="mt-1 text-soft">{author} will not be told who reported it. See the <Link href="/rules" prefetch={false} className="text-ink underline underline-offset-4">rules</Link>.</p>
          <fieldset className="mt-4 grid gap-1">
            <legend className="sr-only">What is wrong with it?</legend>
            {REASONS.map(([value, name]) => (
              <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-white/8">
                <input type="radio" name="reason" value={value} required className="size-5 accent-tint" />{name}
              </label>
            ))}
          </fieldset>
          {error?.form === `report-${id}` && <p role="alert" className="mt-3 text-sm text-alert">{error.text}</p>}
          <div className="mt-5 flex gap-3">
            <button disabled={busy} className="button button-main">Send report</button>
            <button type="button" onClick={() => dialog.current?.close()} className="button button-quiet">Cancel</button>
          </div>
        </form>
      </dialog>
    </>
  );
}

/** Tells the author that nobody else can see this at the moment. */
export const HiddenNote = () => <p className="mt-2 text-sm font-bold text-star">Hidden from everyone else after a report.</p>;
