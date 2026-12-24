/**
 * Runs once when the server starts. The built-in database takes a few seconds
 * to open and holds everything up meanwhile, so open it before the first visit.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && !process.env.DATABASE_URL && !process.env.VERCEL) {
    const { getDb } = await import("./db");
    await getDb();
  }
}
