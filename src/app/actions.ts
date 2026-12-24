"use server";

import { and, count, eq, gt, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, type Database } from "@/db";
import { comment, commentLike, listEntry, rating, report, review, reviewVote, user } from "@/db/schema";
import { getSessionUser, isModerator } from "@/lib/auth";
import { getTitle } from "@/lib/catalog";

export type Result = { ok: true } | { ok: false; error: string; signIn?: boolean };

const Slug = z.string().max(80).refine(async (slug) => (await getTitle(slug)) !== null);
const Id = z.uuid();
const Score = z.number().int().min(1).max(10);

/**
 * Every change goes through here: it needs a session, and input that does not
 * match its description is refused before it reaches the database.
 */
async function save<T>(shape: z.ZodType<T>, input: unknown, work: (db: Database, userId: string, data: T) => Promise<Result | void>, moderatorsOnly = false): Promise<Result> {
  const person = await getSessionUser();
  if (!person) return { ok: false, error: "Sign in to do this.", signIn: true };
  if (moderatorsOnly && !isModerator(person)) return { ok: false, error: "Only moderators can do this." };
  const parsed = await shape.safeParseAsync(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues.find((i) => i.code !== "custom")?.message ?? "That could not be saved." };
  try {
    return (await work(await getDb(), person.id, parsed.data)) ?? { ok: true };
  } catch (error) {
    console.error("Saving failed", error);
    return { ok: false, error: "That was not saved. Try again in a moment." };
  }
}

/** What to say to someone a moderator has stopped from posting. Nothing, for everyone else. */
async function refusal(db: Database, userId: string): Promise<Result | null> {
  const [person] = await db.select({ blockedAt: user.blockedAt }).from(user).where(eq(user.id, userId));
  return person?.blockedAt ? { ok: false, error: "A moderator has stopped this account from posting. You can still rate anime and keep your list." } : null;
}

export const saveRating = async (slug: string, score: number | null) =>
  save(z.object({ slug: Slug, score: Score.nullable() }), { slug, score }, async (db, userId, data) => {
    if (data.score === null) {
      // Removing a rating removes the review that rests on it.
      await db.delete(rating).where(and(eq(rating.userId, userId), eq(rating.anime, data.slug)));
      return;
    }
    await db.insert(rating).values({ userId, anime: data.slug, score: data.score })
      .onConflictDoUpdate({ target: [rating.userId, rating.anime], set: { score: data.score, updatedAt: new Date() } });
  });

const ReviewInput = z.object({
  slug: Slug,
  score: Score,
  title: z.string().trim().min(3, "Give your review a title of at least 3 characters.").max(120, "Keep the title under 120 characters."),
  body: z.string().trim().min(40, "Write at least 40 characters, so readers know why.").max(6000, "Keep the review under 6,000 characters."),
  spoiler: z.boolean(),
});
export const saveReview = async (input: z.input<typeof ReviewInput>) =>
  save(ReviewInput, input, async (db, userId, { slug, score, title, body, spoiler }) => {
    const refused = await refusal(db, userId);
    if (refused) return refused;
    await db.transaction(async (tx) => {
      await tx.insert(rating).values({ userId, anime: slug, score })
        .onConflictDoUpdate({ target: [rating.userId, rating.anime], set: { score, updatedAt: new Date() } });
      await tx.insert(review).values({ userId, anime: slug, title, body, spoiler })
        .onConflictDoUpdate({ target: [review.userId, review.anime], set: { title, body, spoiler, updatedAt: new Date() } });
    });
  });

export const deleteReview = async (id: string) =>
  save(Id, id, async (db, userId, reviewId) => {
    await db.delete(review).where(and(eq(review.id, reviewId), eq(review.userId, userId)));
  });

const CommentInput = z.object({
  slug: Slug,
  body: z.string().trim().min(1, "Write something first.").max(2000, "Keep comments under 2,000 characters."),
  spoiler: z.boolean(),
  episode: z.number().int().min(1).max(20_000).nullable(),
  parentId: Id.nullable(),
});
export const postComment = async (input: z.input<typeof CommentInput>) =>
  save(CommentInput, input, async (db, userId, { slug, parentId, ...data }) => {
    const refused = await refusal(db, userId);
    if (refused) return refused;
    const [recent] = await db.select({ n: count() }).from(comment)
      .where(and(eq(comment.userId, userId), gt(comment.createdAt, sql`now() - interval '1 minute'`)));
    if ((recent?.n ?? 0) >= 6) return { ok: false, error: "That is a lot of comments at once. Wait a minute, then post again." };
    let thread: string | null = null;
    if (parentId) {
      const [parent] = await db.select({ id: comment.id, parentId: comment.parentId }).from(comment).where(and(eq(comment.id, parentId), eq(comment.anime, slug)));
      if (!parent) return { ok: false, error: "The comment you replied to has been deleted." };
      thread = parent.parentId ?? parent.id;
    }
    await db.insert(comment).values({ userId, anime: slug, parentId: thread, ...data });
  });

export const deleteComment = async (id: string) =>
  save(Id, id, async (db, userId, commentId) => {
    await db.delete(comment).where(and(eq(comment.id, commentId), eq(comment.userId, userId)));
  });

export const setHelpful = async (id: string, on: boolean) =>
  save(z.object({ id: Id, on: z.boolean() }), { id, on }, async (db, userId, data) => {
    if (data.on) await db.insert(reviewVote).values({ reviewId: data.id, userId }).onConflictDoNothing();
    else await db.delete(reviewVote).where(and(eq(reviewVote.reviewId, data.id), eq(reviewVote.userId, userId)));
  });

export const setLiked = async (id: string, on: boolean) =>
  save(z.object({ id: Id, on: z.boolean() }), { id, on }, async (db, userId, data) => {
    if (data.on) await db.insert(commentLike).values({ commentId: data.id, userId }).onConflictDoNothing();
    else await db.delete(commentLike).where(and(eq(commentLike.commentId, data.id), eq(commentLike.userId, userId)));
  });

export const setListStatus = async (slug: string, status: string | null) =>
  save(z.object({ slug: Slug, status: z.enum(listEntry.status.enumValues).nullable() }), { slug, status }, async (db, userId, data) => {
    if (data.status === null) {
      await db.delete(listEntry).where(and(eq(listEntry.userId, userId), eq(listEntry.anime, data.slug)));
      return;
    }
    await db.insert(listEntry).values({ userId, anime: data.slug, status: data.status })
      .onConflictDoUpdate({ target: [listEntry.userId, listEntry.anime], set: { status: data.status, updatedAt: new Date() } });
  });

/* ---- Reports and moderation ---- */

const Subject = z.object({ kind: z.enum(["review", "comment"]), id: Id });
/** Reports from this many people hide something until a moderator has looked. */
const HIDE_AFTER = 3;

export const reportWriting = async (input: { kind: "review" | "comment"; id: string; reason: string }) =>
  save(Subject.extend({ reason: z.enum(report.reason.enumValues) }), input, async (db, userId, { kind, id, reason }) => {
    const refused = await refusal(db, userId);
    if (refused) return refused;
    const table = kind === "review" ? review : comment;
    const column = kind === "review" ? report.reviewId : report.commentId;
    const [subject] = await db.select({ userId: table.userId }).from(table).where(eq(table.id, id));
    if (!subject) return { ok: false, error: "This has already been deleted." };
    if (subject.userId === userId) return { ok: false, error: "This is yours. You can delete it instead." };
    const [recent] = await db.select({ n: count() }).from(report).where(and(eq(report.userId, userId), gt(report.createdAt, sql`now() - interval '1 hour'`)));
    if ((recent?.n ?? 0) >= 20) return { ok: false, error: "You have sent a lot of reports. Try again in an hour." };
    await db.insert(report).values({ userId, reason, ...(kind === "review" ? { reviewId: id } : { commentId: id }) }).onConflictDoNothing();
    const [open] = await db.select({ n: count() }).from(report).where(and(eq(column, id), isNull(report.closedAt)));
    if ((open?.n ?? 0) >= HIDE_AFTER) await db.update(table).set({ hiddenAt: new Date() }).where(and(eq(table.id, id), isNull(table.hiddenAt)));
  });

/** A moderator's decision: hide it, or leave it up. Either way its reports are settled. */
export const decide = async (input: { kind: "review" | "comment"; id: string; hide: boolean }) =>
  save(Subject.extend({ hide: z.boolean() }), input, async (db, _, { kind, id, hide }) => {
    const table = kind === "review" ? review : comment;
    const column = kind === "review" ? report.reviewId : report.commentId;
    await db.transaction(async (tx) => {
      await tx.update(table).set({ hiddenAt: hide ? new Date() : null }).where(eq(table.id, id));
      await tx.update(report).set({ closedAt: new Date() }).where(and(eq(column, id), isNull(report.closedAt)));
    });
  }, true);

export const setBlocked = async (userId: string, on: boolean) =>
  save(z.object({ userId: z.string().min(1).max(64), on: z.boolean() }), { userId, on }, async (db, me, data) => {
    if (data.userId === me) return { ok: false, error: "You cannot block yourself." };
    await db.update(user).set({ blockedAt: data.on ? new Date() : null }).where(eq(user.id, data.userId));
  }, true);
