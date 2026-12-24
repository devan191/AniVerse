import sharp from "sharp";
import { KITSU } from "@/lib/media";

const PICTURE = /^(anime|characters|episodes)\/[\w./-]+\.(jpe?g|png|webp|gif)$/i;
const YEAR = 31_536_000;

/**
 * Passes on one picture from Kitsu and lets the hosting network keep it near the
 * visitor. Kitsu is asked for the file and nothing else: a plain rewrite would
 * also hand over the visitor's cookies and address. With ?w=160, it makes the
 * small size that lists use.
 */
export async function GET(request: Request, { params }: RouteContext<"/art/[...path]">) {
  const path = (await params).path.join("/");
  if (!PICTURE.test(path) || path.includes("..")) return new Response("Not found", { status: 404 });
  const width = new URL(request.url).searchParams.get("w");
  if (width !== null && width !== "160") return new Response("Not found", { status: 404 });
  try {
    const picture = await fetch(`${KITSU}/${path}`, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10_000) });
    const type = picture.headers.get("content-type") ?? "";
    if (picture.ok && /^image\/(jpeg|png|webp|gif)$/.test(type)) {
      const keep = { "Cache-Control": `public, max-age=${YEAR}, immutable`, "CDN-Cache-Control": `max-age=${YEAR}` };
      if (!width) return new Response(picture.body, { headers: { "Content-Type": type, ...keep } });
      const small = await sharp(await picture.arrayBuffer()).resize({ width: 160, withoutEnlargement: true }).webp({ quality: 76 }).toBuffer();
      return new Response(new Uint8Array(small), { headers: { "Content-Type": "image/webp", ...keep } });
    }
    await picture.body?.cancel();
    if (picture.status === 404) return new Response("Not found", { status: 404, headers: { "Cache-Control": "public, max-age=3600" } });
  } catch {}
  return new Response("The picture could not be loaded", { status: 502, headers: { "Cache-Control": "no-store" } });
}
