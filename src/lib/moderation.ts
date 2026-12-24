import "server-only";
import { count, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { anime, comment, report, review, user } from "@/db/schema";

export type Writing = {
  kind: "review" | "comment"; id: string; anime: string; animeTitle: string; authorId: string; author: string; blocked: boolean;
  title: string | null; body: string; hidden: boolean;
};
export type Reported = Writing & { reasons: { reason: (typeof report.$inferSelect)["reason"]; count: number }[]; since: string };

const titleOf = (slug: typeof review.anime | typeof comment.anime) => sql<string>`(select ${anime.title} from ${anime} where ${anime.slug} = ${slug})`;
const reviewFields = { id: review.id, anime: review.anime, animeTitle: titleOf(review.anime), authorId: user.id, author: user.name, blockedAt: user.blockedAt, title: review.title, body: review.body, hiddenAt: review.hiddenAt };
const commentFields = { id: comment.id, anime: comment.anime, animeTitle: titleOf(comment.anime), authorId: user.id, author: user.name, blockedAt: user.blockedAt, title: sql<string | null>`null`, body: comment.body, hiddenAt: comment.hiddenAt };
type Row = { id: string; anime: string; animeTitle: string; authorId: string; author: string; blockedAt: Date | null; title: string | null; body: string; hiddenAt: Date | null };
const toWriting = (kind: Writing["kind"], { blockedAt, hiddenAt, ...row }: Row): Writing => ({ kind, ...row, blocked: blockedAt !== null, hidden: hiddenAt !== null });

export async function countOpenReports() {
  const [row] = await (await getDb()).select({ n: count() }).from(report).where(isNull(report.closedAt));
  return row?.n ?? 0;
}

/** Everything waiting for a decision, and past decisions that can be undone. */
export async function getModeration() {
  const db = await getDb();
  const [reviews, comments, hiddenReviews, hiddenComments, blocked] = await Promise.all([
    db.select({ ...reviewFields, reason: report.reason, at: report.createdAt }).from(report)
      .innerJoin(review, eq(review.id, report.reviewId)).innerJoin(user, eq(user.id, review.userId)).where(isNull(report.closedAt)).orderBy(report.createdAt).limit(200),
    db.select({ ...commentFields, reason: report.reason, at: report.createdAt }).from(report)
      .innerJoin(comment, eq(comment.id, report.commentId)).innerJoin(user, eq(user.id, comment.userId)).where(isNull(report.closedAt)).orderBy(report.createdAt).limit(200),
    db.select(reviewFields).from(review).innerJoin(user, eq(user.id, review.userId)).where(isNotNull(review.hiddenAt)).orderBy(desc(review.hiddenAt)).limit(50),
    db.select(commentFields).from(comment).innerJoin(user, eq(user.id, comment.userId)).where(isNotNull(comment.hiddenAt)).orderBy(desc(comment.hiddenAt)).limit(50),
    db.select({ id: user.id, name: user.name }).from(user).where(isNotNull(user.blockedAt)).orderBy(desc(user.blockedAt)).limit(200),
  ]);
  const waiting = new Map<string, Reported>();
  for (const [kind, rows] of [["review", reviews], ["comment", comments]] as const)
    for (const { reason, at, ...row } of rows) {
      const item = waiting.get(row.id) ?? { ...toWriting(kind, row), reasons: [], since: at.toISOString() };
      const known = item.reasons.find((r) => r.reason === reason);
      if (known) known.count++;
      else item.reasons.push({ reason, count: 1 });
      waiting.set(row.id, item);
    }
  const total = (item: Reported) => item.reasons.reduce((sum, r) => sum + r.count, 0);
  return {
    waiting: [...waiting.values()].sort((a, b) => total(b) - total(a)),
    hidden: [...hiddenReviews.map((r) => toWriting("review", r)), ...hiddenComments.map((c) => toWriting("comment", c))].filter((w) => !waiting.has(w.id)),
    blocked,
  };
}
