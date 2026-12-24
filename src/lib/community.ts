import "server-only";
import { and, count, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb } from "@/db";
import { comment, commentLike, listEntry, rating, review, reviewVote, user } from "@/db/schema";

export type ListStatus = (typeof listEntry.$inferSelect)["status"];

export type Review = {
  id: string; author: string; score: number; title: string; body: string; spoiler: boolean;
  createdAt: string; helpful: number; voted: boolean; mine: boolean;
  /** Out of sight for everyone but its author. */
  hidden: boolean;
};
export type Comment = {
  id: string; author: string; body: string; spoiler: boolean; episode: number | null;
  createdAt: string; likes: number; liked: boolean; mine: boolean; hidden: boolean;
};
export type Thread = Comment & { replies: Comment[] };
export type Community = {
  rating: { average: number | null; counts: number[] };
  reviews: Review[];
  threads: Thread[];
  totals: { reviews: number; comments: number };
  me: { score: number | null; status: ListStatus | null } | null;
};

const iso = (date: Date) => date.toISOString();

/** Everything people have said about one anime, and what the viewer did with it. */
export async function getCommunity(anime: string, viewer: string | null, limit = 20): Promise<Community> {
  const db = await getDb();
  // An ID nobody has, so the same queries work for visitors.
  const me = viewer ?? "";
  const seen = (table: typeof review | typeof comment) => or(isNull(table.hiddenAt), eq(table.userId, me));
  const thread = alias(comment, "thread");
  const reviewVotes = db.select({ id: reviewVote.reviewId, n: count().as("n"), voted: sql<boolean>`bool_or(${reviewVote.userId} = ${me})`.as("voted") }).from(reviewVote).groupBy(reviewVote.reviewId).as("votes");
  const likes = db.select({ id: commentLike.commentId, n: count().as("n"), liked: sql<boolean>`bool_or(${commentLike.userId} = ${me})`.as("liked") }).from(commentLike).groupBy(commentLike.commentId).as("likes");
  const commentFields = {
    id: comment.id, parentId: comment.parentId, userId: comment.userId, author: user.name, body: comment.body, spoiler: comment.spoiler,
    episode: comment.episode, createdAt: comment.createdAt, hiddenAt: comment.hiddenAt, likes: likes.n, liked: likes.liked,
  };

  const [scores, reviews, top, [reviewTotal], [commentTotal], [mine], [listed]] = await Promise.all([
    db.select({ score: rating.score, n: count() }).from(rating).where(eq(rating.anime, anime)).groupBy(rating.score),
    db.select({ id: review.id, userId: review.userId, author: user.name, score: rating.score, title: review.title, body: review.body, spoiler: review.spoiler, createdAt: review.createdAt, hiddenAt: review.hiddenAt, helpful: reviewVotes.n, voted: reviewVotes.voted })
      .from(review)
      .innerJoin(user, eq(user.id, review.userId))
      .innerJoin(rating, and(eq(rating.userId, review.userId), eq(rating.anime, review.anime)))
      .leftJoin(reviewVotes, eq(reviewVotes.id, review.id))
      .where(and(eq(review.anime, anime), seen(review)))
      .orderBy(desc(sql`coalesce(${reviewVotes.n}, 0)`), desc(review.createdAt))
      .limit(limit),
    db.select(commentFields).from(comment).innerJoin(user, eq(user.id, comment.userId)).leftJoin(likes, eq(likes.id, comment.id))
      .where(and(eq(comment.anime, anime), isNull(comment.parentId), seen(comment))).orderBy(desc(comment.createdAt)).limit(limit),
    db.select({ n: count() }).from(review).where(and(eq(review.anime, anime), seen(review))),
    // A hidden comment takes its replies with it.
    db.select({ n: count() }).from(comment).leftJoin(thread, eq(thread.id, comment.parentId))
      .where(and(eq(comment.anime, anime), seen(comment), or(isNull(thread.hiddenAt), eq(thread.userId, me)))),
    db.select({ score: rating.score }).from(rating).where(and(eq(rating.anime, anime), eq(rating.userId, me))),
    db.select({ status: listEntry.status }).from(listEntry).where(and(eq(listEntry.anime, anime), eq(listEntry.userId, me))),
  ]);
  const replies = top.length
    ? await db.select(commentFields).from(comment).innerJoin(user, eq(user.id, comment.userId)).leftJoin(likes, eq(likes.id, comment.id))
        .where(and(inArray(comment.parentId, top.map((c) => c.id)), seen(comment))).orderBy(comment.createdAt).limit(300)
    : [];

  const counts = Array<number>(10).fill(0);
  for (const { score, n } of scores) counts[score - 1] = n;
  const votes = counts.reduce((a, b) => a + b, 0);
  const toComment = (c: (typeof top)[number]): Comment => ({
    id: c.id, author: c.author, body: c.body, spoiler: c.spoiler, episode: c.episode, createdAt: iso(c.createdAt),
    likes: c.likes ?? 0, liked: c.liked ?? false, mine: c.userId === viewer, hidden: c.hiddenAt !== null,
  });
  return {
    rating: { average: votes ? counts.reduce((sum, n, i) => sum + n * (i + 1), 0) / votes : null, counts },
    reviews: reviews.map(({ userId, createdAt, hiddenAt, helpful, voted, ...r }) => ({ ...r, hidden: hiddenAt !== null, createdAt: iso(createdAt), helpful: helpful ?? 0, voted: voted ?? false, mine: userId === viewer })),
    threads: top.map((c) => ({ ...toComment(c), replies: replies.filter((r) => r.parentId === c.id).map(toComment) })),
    totals: { reviews: reviewTotal?.n ?? 0, comments: commentTotal?.n ?? 0 },
    me: viewer ? { score: mine?.score ?? null, status: listed?.status ?? null } : null,
  };
}

export type LatestReview = { id: string; anime: string; author: string; score: number; title: string; body: string };
export async function getLatestReviews(limit = 12): Promise<LatestReview[]> {
  const db = await getDb();
  return db.select({ id: review.id, anime: review.anime, author: user.name, score: rating.score, title: review.title, body: review.body })
    .from(review)
    .innerJoin(user, eq(user.id, review.userId))
    .innerJoin(rating, and(eq(rating.userId, review.userId), eq(rating.anime, review.anime)))
    .where(and(eq(review.spoiler, false), isNull(review.hiddenAt))).orderBy(desc(review.createdAt)).limit(limit);
}

export async function getLibrary(userId: string) {
  const db = await getDb();
  const [list, ratings] = await Promise.all([
    db.select({ anime: listEntry.anime, status: listEntry.status }).from(listEntry).where(eq(listEntry.userId, userId)).orderBy(desc(listEntry.updatedAt)),
    db.select({ anime: rating.anime, score: rating.score }).from(rating).where(eq(rating.userId, userId)).orderBy(desc(rating.score), desc(rating.updatedAt)),
  ]);
  return { list, ratings };
}
