/**
 * Looks at artwork once, in memory, and keeps only numbers about it: the colour
 * a poster is remembered by, and where the subject of a wide picture stands.
 */
import sharp from "sharp";
import { get, inTurn, Refused } from "./sources/request.ts";

const MEDIA = "https://media.kitsu.app";

const linear = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** sRGB to OKLCH, where equal steps look equal, so hues can be compared fairly. */
function oklch(red: number, green: number, blue: number) {
  const [r, g, b] = [linear(red), linear(green), linear(blue)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(A, B), ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360] as const;
}

/** The strongest group of similar hues, ignoring near-black, near-white and grey. */
export async function dominant(image: Buffer): Promise<{ hue: number; chroma: number }> {
  const { data, info } = await sharp(image).resize(40, 56, { fit: "fill" }).removeAlpha().toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
  const bins = Array.from({ length: 24 }, () => ({ weight: 0, chroma: 0, x: 0, y: 0 }));
  for (let i = 0; i < data.length; i += info.channels) {
    const [l, c, h] = oklch(data[i]!, data[i + 1]!, data[i + 2]!);
    if (l < 0.18 || l > 0.96 || c < 0.035) continue;
    // Skin tones are on every poster, so they count for less.
    const weight = c * (h > 30 && h < 75 && c < 0.11 ? 0.35 : 1);
    const bin = bins[Math.floor(h / 15) % 24]!;
    bin.weight += weight;
    bin.chroma += weight * c;
    bin.x += weight * Math.cos((h * Math.PI) / 180);
    bin.y += weight * Math.sin((h * Math.PI) / 180);
  }
  const score = (i: number) => bins[i]!.weight + 0.5 * (bins[(i + 1) % 24]!.weight + bins[(i + 23) % 24]!.weight);
  const best = bins[bins.map((_, i) => i).sort((a, b) => score(b) - score(a))[0]!]!;
  if (!best.weight) return { hue: 260, chroma: 0.02 };
  return { hue: Math.round(((Math.atan2(best.y, best.x) * 180) / Math.PI + 360) % 360), chroma: Math.round((best.chroma / best.weight) * 1000) / 1000 };
}

/**
 * How wide the original really is, because Kitsu enlarges small ones, and how
 * far from the left the subject of the picture we show stands, in percent.
 */
export async function focus(original: Buffer, shown: Buffer): Promise<{ coverWidth: number; coverFocus: number }> {
  const { width: coverWidth = 0 } = await sharp(original).metadata();
  const { width = 0, height = 1 } = await sharp(shown).metadata();
  // Screens show about 40% of its width, so ask where a window of that shape would go.
  const { info } = await sharp(shown).resize(Math.round(height * 1.7), height, { fit: "cover", position: sharp.strategy.attention }).toBuffer({ resolveWithObject: true });
  const spare = width - info.width;
  const left = Math.abs(info.cropOffsetLeft ?? 0);
  return { coverWidth, coverFocus: spare > 0 ? Math.round(Math.min(100, Math.max(0, (left / spare) * 100))) : 50 };
}

/** One bad picture does not matter. Being refused does, so then we stop and keep what we have. */
export async function look<T>(jobs: { id: number; paths: string[] }[], study: (...images: Buffer[]) => Promise<T>) {
  const found = new Map<number, T>();
  await inTurn(jobs, 4, async ({ id, paths }) => {
    try {
      const images = [];
      for (const path of paths) images.push(Buffer.from(await (await get(`${MEDIA}/${path}`, {}, 20_000)).arrayBuffer()));
      found.set(id, await study(...images));
    } catch (error) {
      if (error instanceof Refused) throw error;
    }
  }).catch(() => undefined);
  return found;
}
