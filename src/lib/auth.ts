import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { lt } from "drizzle-orm";
import { headers } from "next/headers";
import { after } from "next/server";
import { getDb, type Database } from "@/db";
import * as schema from "@/db/schema";
import { sendMail } from "./mail";
import { SITE_URL } from "./site";

const HOME = process.env.BETTER_AUTH_URL ?? SITE_URL;

/** Removes what is no longer needed: old sign-ins, used-up links and counts of tries. */
async function tidy(db: Database) {
  const now = new Date();
  await db.delete(schema.session).where(lt(schema.session.expiresAt, now));
  await db.delete(schema.verification).where(lt(schema.verification.expiresAt, now));
  await db.delete(schema.rateLimit).where(lt(schema.rateLimit.lastRequest, now.getTime() - 86_400_000));
}

const create = (db: Database) =>
  betterAuth({
    appName: "AniVerse",
    baseURL: HOME,
    database: drizzleAdapter(db, { provider: "pg", schema }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: 3600,
      // Whoever knew the old password is signed out everywhere.
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: ({ user, token }) =>
        sendMail({
          to: user.email,
          subject: "Choose a new AniVerse password",
          text: `Hello ${user.name},\n\nOpen this link to choose a new password. It works once, for one hour:\n\n${HOME}/reset-password?token=${token}\n\nIf you did not ask for this, ignore this message. Your password stays as it is.`,
        }),
      onPasswordReset: ({ user }) =>
        sendMail({
          to: user.email,
          subject: "Your AniVerse password was changed",
          text: `Hello ${user.name},\n\nYour password was just changed, and every device was signed out.\n\nIf that was not you, choose a new one now: ${HOME}/forgot-password`,
        }).catch((error) => console.error("The notice about a changed password was not sent", error)),
    },
    databaseHooks: { session: { create: { after: async () => after(() => tidy(db).catch((error) => console.error("Tidying up failed", error))) } } },
    // Mail is sent after the reply, so its timing does not show whether an account exists.
    advanced: { backgroundTasks: { handler: (task) => after(() => task) } },
    user: { deleteUser: { enabled: true } },
    // Kept in the database, because serverless functions do not share memory.
    rateLimit: {
      enabled: process.env.NODE_ENV === "production" && process.env.LOCAL_DB !== "memory",
      storage: "database",
      window: 60,
      max: 60,
      customRules: { "/sign-in/email": { window: 60, max: 8 }, "/sign-up/email": { window: 3600, max: 10 }, "/request-password-reset": { window: 3600, max: 5 }, "/reset-password": { window: 60, max: 8 } },
    },
    telemetry: { enabled: false },
  });

let auth: Promise<ReturnType<typeof create>> | undefined;
export const getAuth = () => (auth ??= getDb().then(create).catch((error) => { auth = undefined; throw error; }));

export async function getSessionUser() {
  // Asked for first, so that a build stops here instead of opening the database.
  const request = await headers();
  const session = await (await getAuth()).api.getSession({ headers: request });
  return session?.user ?? null;
}

/** Moderators are named in the server's settings, so nobody can become one through the site. */
export const isModerator = (user: { email: string } | null) =>
  user !== null && (process.env.MODERATOR_EMAILS ?? "").toLowerCase().split(",").map((email) => email.trim()).includes(user.email.toLowerCase());
