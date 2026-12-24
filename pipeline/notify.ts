import { batches } from "./sources/request.ts";

/**
 * Tells the site which pages are out of date. It rebuilds each of them in the
 * background on the next visit. If the site cannot be told, its pages still
 * refresh by themselves within a day.
 */
export async function notify(slugs: string[], { SITE_URL: site, SYNC_SECRET: secret } = process.env) {
  if (!site || !secret) return console.log("SITE_URL and SYNC_SECRET are not set, so no pages were refreshed.");
  for (const anime of slugs.length ? batches(slugs, 500) : []) {
    const response = await fetch(new URL("/api/revalidate", site), {
      method: "POST",
      headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
      body: JSON.stringify({ anime }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`The catalogue is up to date, but the site refused to refresh its pages (${response.status}).`);
  }
  console.log(`Asked the site to refresh ${slugs.length} anime.`);
}
