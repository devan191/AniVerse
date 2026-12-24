"use client";

import { useState } from "react";
import { deleteComment, postComment, setLiked } from "@/app/actions";
import type { Comment, Thread } from "@/lib/community";
import { ago } from "@/lib/format";
import { Avatar, CommunityState, Spoiler, useCommunity } from "./community";
import { HiddenNote, ReportButton } from "./report-button";

export function Discussion({ episodes }: { episodes: number }) {
  const { data, showMore } = useCommunity();
  const [episode, setEpisode] = useState<number | null>(null);
  const threads = data?.threads.filter((t) => episode === null || t.episode === episode) ?? [];
  const discussed = [...new Set(data?.threads.flatMap((t) => t.episode ?? []))].sort((a, b) => a - b);
  return (
    <section id="discussion" aria-labelledby="discussion-title" className="page">
      <h2 id="discussion-title" className="heading">Discussion {data && data.totals.comments > 0 && <span className="font-normal text-soft">{data.totals.comments}</span>}</h2>
      <CommunityState />
      {data && (
        <div className="mt-6 max-w-3xl">
          <CommentForm episodes={episodes} />
          {discussed.length > 0 && (
            <div role="group" aria-label="Show comments about" className="mt-8 flex flex-wrap gap-2">
              {[null, ...discussed].map((n) => (
                <button key={n ?? "all"} type="button" aria-pressed={episode === n} onClick={() => setEpisode(n)} className="button button-quiet min-h-10 px-4 text-sm aria-pressed:bg-ink aria-pressed:text-black">{n === null ? "Everything" : `Episode ${n}`}</button>
              ))}
            </div>
          )}
          <ul className="mt-8 grid gap-8">{threads.map((thread) => <ThreadItem key={thread.id} thread={thread} />)}</ul>
          {data.threads.length >= 20 && data.threads.length % 20 === 0 && data.threads.length < 100 && <button type="button" onClick={showMore} className="button button-quiet mt-8">Show older comments</button>}
        </div>
      )}
    </section>
  );
}

function ThreadItem({ thread }: { thread: Thread }) {
  const [replying, setReplying] = useState(false);
  return (
    <li>
      <CommentItem comment={thread} onReply={() => setReplying((r) => !r)} />
      {(thread.replies.length > 0 || replying) && (
        <div className="mt-5 ml-5 grid gap-5 border-l-2 border-white/14 pl-6 sm:ml-5 sm:pl-8">
          {thread.replies.length > 0 && <ul className="grid gap-5">{thread.replies.map((reply) => <li key={reply.id}><CommentItem comment={reply} onReply={() => setReplying(true)} /></li>)}</ul>}
          {replying && <CommentForm parent={thread} onDone={() => setReplying(false)} />}
        </div>
      )}
    </li>
  );
}

function CommentItem({ comment, onReply }: { comment: Comment; onReply: () => void }) {
  const { busy, run } = useCommunity();
  const small = "min-h-10 rounded-full px-3 text-sm font-bold text-soft hover:bg-white/10 hover:text-ink disabled:opacity-50";
  return (
    <article className="flex gap-4">
      <Avatar name={comment.author} />
      <div className="min-w-0 grow">
        <p className="flex flex-wrap items-baseline gap-x-3">
          <span className="font-bold">{comment.author}</span>
          <time dateTime={comment.createdAt} className="text-sm text-soft">{ago(comment.createdAt)}</time>
          {comment.episode && <span className="text-sm font-bold text-tint">Episode {comment.episode}</span>}
        </p>
        {comment.hidden && <HiddenNote />}
        <Spoiler on={comment.spoiler && !comment.mine}><p className="mt-1 whitespace-pre-line wrap-anywhere">{comment.body}</p></Spoiler>
        <div className="-ml-3 mt-1 flex gap-1">
          <button type="button" disabled={busy} aria-pressed={comment.liked} onClick={() => void run(() => setLiked(comment.id, !comment.liked))} className={`${small} aria-pressed:text-tint`}>
            {comment.liked ? "Liked" : "Like"}{comment.likes > 0 && <span className="ml-1.5 tabular-nums">{comment.likes}</span>}
          </button>
          <button type="button" onClick={onReply} className={small}>Reply</button>
          {comment.mine && <button type="button" disabled={busy} onClick={() => { if (confirm("Delete this comment and its replies?")) void run(() => deleteComment(comment.id)); }} className={small}>Delete</button>}
          {!comment.mine && <ReportButton kind="comment" id={comment.id} author={comment.author} className={small} />}
        </div>
      </div>
    </article>
  );
}

function CommentForm({ parent, episodes = 0, onDone }: { parent?: Comment; episodes?: number; onDone?: () => void }) {
  const { slug, name, data, busy, error, run } = useCommunity();
  const [body, setBody] = useState("");
  const id = parent?.id ?? "comment";
  const label = parent ? `Reply to ${parent.author}` : `Say something about ${name}`;
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        const target = event.currentTarget;
        const form = new FormData(target);
        void run(() => postComment({ slug, body, spoiler: form.has("spoiler"), episode: Number(form.get("episode")) || null, parentId: parent?.id ?? null }), id)
          .then((saved) => { if (saved) { setBody(""); target.reset(); onDone?.(); } });
      }}
    >
      <textarea aria-label={label} placeholder={label} value={body} onChange={(event) => setBody(event.target.value)} rows={parent ? 2 : 3} maxLength={2000} autoFocus={parent !== undefined} className="field resize-y" />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {!parent && episodes > 1 && episodes <= 3000 && (
          <label className="flex items-center gap-2 text-sm text-soft">About episode
            <input name="episode" type="number" inputMode="numeric" min={1} max={episodes} placeholder="any" className="field min-h-10 w-24 px-3 py-1" />
          </label>
        )}
        <label className="mr-auto flex min-h-10 items-center gap-2 text-sm text-soft"><input type="checkbox" name="spoiler" className="size-4.5 accent-tint" />Contains spoilers</label>
        {parent && <button type="button" onClick={onDone} className="button button-quiet min-h-11">Cancel</button>}
        <button disabled={busy || !body.trim()} className="button button-main min-h-11">{data?.me ? (parent ? "Post reply" : "Post comment") : "Sign in to post"}</button>
      </div>
      {error?.form === id && <p role="alert" className="text-sm text-alert">{error.text}</p>}
    </form>
  );
}
