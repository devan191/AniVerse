import { getTitles } from "@/lib/catalog";
import { getLatestReviews } from "@/lib/community";
import { mediaUrl } from "@/lib/media";

export const dynamic = "force-dynamic";

export async function GET() {
  const latest = await getLatestReviews();
  const titles = await getTitles(latest.map((review) => review.anime));
  const reviews = latest.flatMap((review) => {
    const title = titles.get(review.anime);
    return title ? [{ ...review, body: review.body.slice(0, 260), animeTitle: title.title, poster: mediaUrl(title.poster[0]), color: title.color }] : [];
  });
  return Response.json(reviews, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=600" } });
}
