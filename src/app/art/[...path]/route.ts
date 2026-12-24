import { KITSU } from "@/lib/media";

const PICTURE = /^(anime|characters|episodes)\/[\w./-]+\.(jpe?g|png|webp|gif)$/i;
const YEAR = 31_536_000;

/**
 * Passes on one picture from Kitsu and lets the hosting network keep it near the
 * visitor. Kitsu is asked for the file and nothing else: a plain rewrite would
 * also hand over the visitor's cookies and address.
 */
export async function GET(_: Request, { params }: RouteContext<"/art/[...path]">) {
  const path = (await params).path.join("/");
  if (!PICTURE.test(path) || path.includes("..")) return new Response("Not found", { status: 404 });
  try {
    const picture = await fetch(`${KITSU}/${path}`, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10_000) });
    const type = picture.headers.get("content-type") ?? "";
    if (picture.ok && /^image\/(jpeg|png|webp|gif)$/.test(type))
      return new Response(picture.body, { headers: { "Content-Type": type, "Cache-Control": `public, max-age=${YEAR}, immutable`, "CDN-Cache-Control": `max-age=${YEAR}` } });
    await picture.body?.cancel();
    if (picture.status === 404) return new Response("Not found", { status: 404, headers: { "Cache-Control": "public, max-age=3600" } });
  } catch {}
  return new Response("The picture could not be loaded", { status: 502, headers: { "Cache-Control": "no-store" } });
}
