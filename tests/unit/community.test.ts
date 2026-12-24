import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { beforeAll, expect, it } from "vitest";
import { getDb, type Database } from "@/db";
import { comment, commentLike, rating, report, review, reviewVote, user } from "@/db/schema";
import { getCommunity, getLatestReviews } from "@/lib/community";
import { countOpenReports, getModeration } from "@/lib/moderation";

// Runs on a real PostgreSQL that lives in memory, with the real migrations.
process.env.LOCAL_DB = "memory";
delete process.env.DATABASE_URL;

let db: Database;
const people = ["asha", "ren", "mika"];
const first = randomUUID();
beforeAll(async () => {
  db = await getDb();
  await db.insert(user).values(people.map((id) => ({ id, name: id, email: `${id}@example.test` })));
  await db.insert(rating).values([10, 8, 3].map((score, i) => ({ userId: people[i]!, anime: "monster", score })));
  const [r] = await db.insert(review).values({ userId: "asha", anime: "monster", title: "Slow and sure", body: "It takes its time and is right to." }).returning();
  await db.insert(reviewVote).values(["ren", "mika"].map((userId) => ({ userId, reviewId: r!.id })));
  await db.insert(comment).values({ id: first, userId: "ren", anime: "monster", body: "First" });
  await db.insert(comment).values({ userId: "asha", anime: "monster", parentId: first, body: "Reply" });
  await db.insert(commentLike).values({ userId: "asha", commentId: first });
});

it("adds up ratings and keeps them per anime", async () => {
  const { rating: r } = await getCommunity("monster", null);
  expect(r.average).toBe(7);
  expect(r.counts).toEqual([0, 0, 1, 0, 0, 0, 0, 1, 0, 1]);
  expect((await getCommunity("akira", null)).rating.average).toBeNull();
});

it("shows each reader their own votes and only their own", async () => {
  const ren = await getCommunity("monster", "ren");
  expect(ren.reviews[0]).toMatchObject({ score: 10, helpful: 2, voted: true, mine: false });
  expect(ren.threads[0]).toMatchObject({ body: "First", likes: 1, liked: false, mine: true });
  expect(ren.threads[0]!.replies.map((c) => c.body)).toEqual(["Reply"]);
  expect(ren.me).toEqual({ score: 8, status: null });
  const visitor = await getCommunity("monster", null);
  expect(visitor.me).toBeNull();
  expect(visitor.reviews[0]).toMatchObject({ voted: false, mine: false });
  expect(JSON.stringify(visitor)).not.toContain("example.test");
});

it("refuses scores outside 1 to 10", async () => {
  await expect(db.insert(rating).values({ userId: "ren", anime: "akira", score: 11 })).rejects.toThrow();
});

it("hides writing from everyone but its author", async () => {
  await db.update(comment).set({ hiddenAt: new Date() }).where(eq(comment.id, first));
  await db.update(review).set({ hiddenAt: new Date() }).where(eq(review.userId, "asha"));
  const visitor = await getCommunity("monster", null);
  expect(visitor.threads).toEqual([]);
  expect(visitor.reviews).toEqual([]);
  // The reply under a hidden comment is out of sight too, so it is not counted.
  expect(visitor.totals).toEqual({ reviews: 0, comments: 0 });
  expect(await getLatestReviews()).toEqual([]);
  expect((await getCommunity("monster", "ren")).threads[0]).toMatchObject({ body: "First", hidden: true, mine: true });
  expect((await getCommunity("monster", "asha")).reviews[0]).toMatchObject({ hidden: true, mine: true });
  await db.update(comment).set({ hiddenAt: null });
  await db.update(review).set({ hiddenAt: null });
});

it("gathers reports into one decision, and takes one report a person", async () => {
  await db.insert(report).values([{ userId: "asha", commentId: first, reason: "spam" }, { userId: "mika", commentId: first, reason: "spam" }]);
  await expect(db.insert(report).values({ userId: "asha", commentId: first, reason: "abuse" })).rejects.toThrow();
  await expect(db.insert(report).values({ userId: "asha", reason: "abuse" })).rejects.toThrow();
  expect(await countOpenReports()).toBe(2);
  const { waiting, hidden, blocked } = await getModeration();
  expect(waiting).toHaveLength(1);
  expect(waiting[0]).toMatchObject({ kind: "comment", author: "ren", hidden: false, reasons: [{ reason: "spam", count: 2 }] });
  expect([hidden, blocked]).toEqual([[], []]);
  await db.update(report).set({ closedAt: new Date() });
  expect((await getModeration()).waiting).toEqual([]);
});

it("removes everything a person wrote when their account goes", async () => {
  expect(await getLatestReviews()).toHaveLength(1);
  await db.delete(user).where(eq(user.id, "asha"));
  const left = await getCommunity("monster", null);
  expect(left.reviews).toEqual([]);
  expect(left.threads[0]!.replies).toEqual([]);
  expect(left.rating.average).toBe(5.5);
});
