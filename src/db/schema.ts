import { relations, sql } from "drizzle-orm";
import {
  bigint, boolean, check, foreignKey, index, integer, pgEnum, pgTable, primaryKey, smallint, text, timestamp, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";
import { anime } from "./catalogue.ts";

export * from "./catalogue.ts";

const created = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updated = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date());

/* ---- Accounts, in the shape Better Auth expects ---- */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  /** Set when a moderator stops this person from posting. They can still sign in, rate and keep a list. */
  blockedAt: timestamp("blocked_at", { withTimezone: true }),
  createdAt: created(),
  updatedAt: updated(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  token: text("token").notNull().unique(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [index("session_user").on(t.userId)]);

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  /** A salted scrypt hash. The password itself is never stored. */
  password: text("password"),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [index("account_user").on(t.userId)]);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [index("verification_identifier").on(t.identifier)]);

export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

/* ---- What people do ---- */

/** The address of an anime in the catalogue. One with ratings or comments cannot be deleted by accident. */
const about = () => text("anime").notNull().references(() => anime.slug, { onUpdate: "cascade" });
const member = () => text("user_id").notNull().references(() => user.id, { onDelete: "cascade" });

export const rating = pgTable("rating", {
  userId: member(),
  anime: about(),
  score: smallint("score").notNull(),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [
  primaryKey({ columns: [t.userId, t.anime] }),
  index("rating_anime").on(t.anime, t.score),
  check("rating_range", sql`${t.score} between 1 and 10`),
]);

/** Hidden writing is shown only to its author and to moderators. */
const hidden = () => timestamp("hidden_at", { withTimezone: true });

/** A review always belongs to a rating, so its score has one home. */
export const review = pgTable("review", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: member(),
  anime: text("anime").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  spoiler: boolean("spoiler").notNull().default(false),
  hiddenAt: hidden(),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [
  uniqueIndex("review_once").on(t.userId, t.anime),
  index("review_anime").on(t.anime, t.createdAt),
  index("review_latest").on(t.createdAt),
  foreignKey({ columns: [t.userId, t.anime], foreignColumns: [rating.userId, rating.anime] }).onDelete("cascade"),
]);

export const reviewVote = pgTable("review_vote", {
  reviewId: uuid("review_id").notNull().references(() => review.id, { onDelete: "cascade" }),
  userId: member(),
  createdAt: created(),
}, (t) => [primaryKey({ columns: [t.reviewId, t.userId] })]);

export const comment = pgTable("comment", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: member(),
  anime: about(),
  /** Set when the comment is about one episode. */
  episode: integer("episode"),
  /** Set on replies. Replies to replies join the same thread. */
  parentId: uuid("parent_id"),
  body: text("body").notNull(),
  spoiler: boolean("spoiler").notNull().default(false),
  hiddenAt: hidden(),
  createdAt: created(),
}, (t) => [
  index("comment_anime").on(t.anime, t.createdAt),
  index("comment_parent").on(t.parentId, t.createdAt),
  index("comment_user").on(t.userId, t.createdAt),
  foreignKey({ columns: [t.parentId], foreignColumns: [t.id] }).onDelete("cascade"),
]);

export const commentLike = pgTable("comment_like", {
  commentId: uuid("comment_id").notNull().references(() => comment.id, { onDelete: "cascade" }),
  userId: member(),
  createdAt: created(),
}, (t) => [primaryKey({ columns: [t.commentId, t.userId] })]);

export const reportReason = pgEnum("report_reason", ["spam", "abuse", "spoiler", "other"]);
/** Someone asking a moderator to look at a review or a comment. */
export const report = pgTable("report", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: member(),
  reviewId: uuid("review_id").references(() => review.id, { onDelete: "cascade" }),
  commentId: uuid("comment_id").references(() => comment.id, { onDelete: "cascade" }),
  reason: reportReason("reason").notNull(),
  /** Set once a moderator has decided. */
  closedAt: timestamp("closed_at", { withTimezone: true }),
  createdAt: created(),
}, (t) => [
  uniqueIndex("report_review_once").on(t.reviewId, t.userId),
  uniqueIndex("report_comment_once").on(t.commentId, t.userId),
  index("report_user").on(t.userId, t.createdAt),
  index("report_open").on(t.createdAt).where(sql`${t.closedAt} is null`),
  check("report_one_subject", sql`num_nonnulls(${t.reviewId}, ${t.commentId}) = 1`),
]);

export const listStatus = pgEnum("list_status", ["planned", "watching", "watched", "dropped"]);
export const listEntry = pgTable("list_entry", {
  userId: member(),
  anime: about(),
  status: listStatus("status").notNull(),
  createdAt: created(),
  updatedAt: updated(),
}, (t) => [primaryKey({ columns: [t.userId, t.anime] }), index("list_user").on(t.userId, t.updatedAt)]);

export const userRelations = relations(user, ({ many }) => ({ sessions: many(session), accounts: many(account) }));
export const sessionRelations = relations(session, ({ one }) => ({ user: one(user, { fields: [session.userId], references: [user.id] }) }));
export const accountRelations = relations(account, ({ one }) => ({ user: one(user, { fields: [account.userId], references: [user.id] }) }));
