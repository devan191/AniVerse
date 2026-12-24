import { createHash, timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { ALL, animeTag } from "@/lib/catalog";

const Changes = z.object({ anime: z.array(z.string().min(1).max(80)).max(500) });
const digest = (text: string) => createHash("sha256").update(text).digest();

/**
 * pipeline/sync.ts calls this after an update. Pages about these anime are
 * rebuilt in the background on their next visit; until then visitors get the
 * version there is. Nobody waits.
 */
export async function POST(request: Request) {
  const secret = process.env.SYNC_SECRET;
  const given = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  // Comparing fingerprints takes the same time however much of a guess is right.
  if (!secret || !timingSafeEqual(digest(given), digest(secret))) return Response.json({ error: "This address is for the update script." }, { status: 401 });
  const changes = Changes.safeParse(await request.json().catch(() => null));
  if (!changes.success) return Response.json({ error: "Send { anime: [address, …] }, at most 500." }, { status: 400 });
  for (const slug of changes.data.anime) revalidateTag(animeTag(slug), "max");
  if (changes.data.anime.length) revalidateTag(ALL, "max");
  return Response.json({ refreshed: changes.data.anime.length });
}
