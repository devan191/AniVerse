import { z } from "zod";
import { search } from "@/lib/catalog";

const Query = z.string().trim().min(1).max(80);

export async function GET(request: Request) {
  const query = Query.safeParse(new URL(request.url).searchParams.get("q"));
  if (!query.success) return Response.json({ error: "Send a title of 1 to 80 characters as q." }, { status: 400 });
  return Response.json(await search(query.data), {
    // New anime may arrive any hour, so the CDN answers repeat searches for an hour, and refreshes them in the background.
    headers: { "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=604800" },
  });
}
