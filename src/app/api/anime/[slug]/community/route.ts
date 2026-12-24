import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { getTitle } from "@/lib/catalog";
import { getCommunity } from "@/lib/community";

const Limit = z.coerce.number().int().min(1).max(100).catch(20);

/**
 * Signed-in readers send ?me=1 and get their own votes too, never cached.
 * Everyone else shares one copy, so a popular page costs one query every 20 seconds.
 */
export async function GET(request: Request, { params }: RouteContext<"/api/anime/[slug]/community">) {
  const { slug } = await params;
  if (!(await getTitle(slug))) return Response.json({ error: "There is no anime at this address." }, { status: 404 });
  const query = new URL(request.url).searchParams;
  const personal = query.has("me");
  const user = personal ? await getSessionUser() : null;
  return Response.json(await getCommunity(slug, user?.id ?? null, Limit.parse(query.get("limit") ?? 20)), {
    headers: { "Cache-Control": personal ? "private, no-store" : "public, s-maxage=20, stale-while-revalidate=120" },
  });
}
