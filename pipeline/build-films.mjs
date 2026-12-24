/**
 * Prepares everything the site shows about the films it plays.
 *
 * Reads content/films.json (written by hand) and local copies in .cache/films/,
 * then writes:
 *   public/media/<slug>/  stills in AVIF and WebP at several widths, a scrub
 *                         preview sheet and, for the opening film, a muted loop
 *   data/films.json       everything the app needs, including sizes and colours
 *
 * File names contain a content hash, so browsers can cache them forever.
 */
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { promisify } from "node:util";
import sharp from "sharp";

const run = promisify(execFile);
const WIDTHS = [320, 480, 640, 960, 1280, 1920];
const hash = (buffer) => createHash("sha256").update(buffer).digest("hex").slice(0, 8);

const films = JSON.parse(readFileSync("content/films.json", "utf8"));
const commons = JSON.parse(readFileSync("content/commons.json", "utf8"));

async function grab(input, seconds, filter = "null") {
  const { stdout } = await run(
    "ffmpeg",
    ["-loglevel", "error", "-ss", String(seconds), "-i", input, "-frames:v", "1", "-vf", filter, "-f", "image2pipe", "-c:v", "png", "-"],
    { encoding: "buffer", maxBuffer: 1 << 26 },
  );
  return stdout;
}

async function still(film, folder, index) {
  // Prefer a full-size frame if one was fetched, else use the local copy.
  const large = `.cache/frames/${film.slug}-${index}.png`;
  const source = existsSync(large) ? readFileSync(large) : await grab(film.file, film.stills[index]);
  const picture = film.trim ? await sharp(source).extract(await inset(source, film)).png().toBuffer() : source;
  const { width, height } = await sharp(picture).metadata();
  const id = hash(picture);
  const widths = WIDTHS.filter((w) => w < width);
  if (width <= 1920) widths.push(width);
  await Promise.all(
    widths.flatMap((w) => {
      const resized = sharp(picture).resize(w);
      return [
        resized.clone().avif({ quality: 52, effort: 5 }).toFile(`${folder}/${id}-${w}.avif`),
        resized.clone().webp({ quality: 74 }).toFile(`${folder}/${id}-${w}.webp`),
      ];
    }),
  );
  const { dominant } = await sharp(picture).stats();
  const hex = [dominant.r, dominant.g, dominant.b].map((v) => v.toString(16).padStart(2, "0")).join("");
  return { base: `/media/${film.slug}/${id}`, widths, width, height, color: `#${hex}` };
}

/** Old prints sit between black bars and have rough edges. Keep only the picture. */
async function inset(source, { trim, shape }) {
  const { width, height } = await sharp(source).metadata();
  const inner = Math.min(width, height * shape);
  const w = Math.round(inner * (1 - 2 * trim));
  const h = Math.round(height * (1 - 2 * trim));
  return { left: Math.round((width - w) / 2), top: Math.round((height - h) / 2), width: w, height: h };
}

async function frames(film, folder, meta) {
  const columns = 10;
  const every = Math.max(2, Math.ceil(meta.duration / 100));
  const count = Math.floor(meta.duration / every);
  const width = 176;
  const height = Math.round((width * meta.height) / meta.width / 2) * 2;
  const raw = `.cache/${film.slug}-frames.png`;
  await run("ffmpeg", [
    "-y", "-loglevel", "error", "-i", film.file,
    "-vf", `fps=1/${every},scale=${width}:${height},tile=${columns}x${Math.ceil(count / columns)}`,
    "-frames:v", "1", raw,
  ]);
  const image = await sharp(raw).webp({ quality: 58 }).toBuffer();
  const name = `frames-${hash(image)}.webp`;
  writeFileSync(`${folder}/${name}`, image);
  return { src: `/media/${film.slug}/${name}`, columns, count, every, width, height };
}

async function loop(film, folder) {
  if (!film.loop) return null;
  const [start, length] = film.loop;
  const input = existsSync(`.cache/frames/${film.slug}-loop.webm`)
    ? ["-i", `.cache/frames/${film.slug}-loop.webm`]
    : ["-ss", String(start), "-t", String(length), "-i", film.file];
  const make = async (extension, codec) => {
    const raw = `.cache/${film.slug}-loop.${extension}`;
    await run("ffmpeg", ["-y", "-loglevel", "error", ...input, "-an", "-vf", "scale='min(1280,iw)':-2,fps=24", ...codec, raw]);
    const data = readFileSync(raw);
    const name = `loop-${hash(data)}.${extension}`;
    writeFileSync(`${folder}/${name}`, data);
    return `/media/${film.slug}/${name}`;
  };
  const [webm, mp4] = await Promise.all([
    make("webm", ["-c:v", "libvpx-vp9", "-crf", "38", "-b:v", "0", "-row-mt", "1", "-cpu-used", "4"]),
    make("mp4", ["-c:v", "libx264", "-crf", "28", "-preset", "medium", "-pix_fmt", "yuv420p", "-movflags", "+faststart"]),
  ]);
  return { webm, mp4 };
}

const LABELS = { "240p.vp9.webm": 240, "480p.vp9.webm": 480, "1080p.vp9.webm": 1080, "360p.mpeg4.mov": 360 };

async function build(film) {
  const meta = Object.values(commons.query.pages).find((page) => page.title === `File:${film.commons}`)?.videoinfo[0];
  if (!meta) throw new Error(`No Commons record for ${film.commons}`);
  film.file = `.cache/films/${film.slug}.webm`;
  if (!existsSync(film.file)) throw new Error(`Missing ${film.file}`);
  const folder = `public/media/${film.slug}`;
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  const [stills, sheet, clip] = await Promise.all([
    Promise.all(film.stills.map((_, index) => still(film, folder, index))),
    frames(film, folder, meta),
    loop(film, folder),
  ]);
  return {
    slug: film.slug, title: film.title, native: film.native, year: film.year, maker: film.maker,
    synopsis: film.synopsis, sound: film.sound, duration: Math.round(meta.duration),
    licence: film.licence, credit: film.credit, sourceUrl: meta.descriptionurl,
    stills, loop: clip, frames: sheet,
    sources: meta.derivatives
      .filter((d) => LABELS[d.transcodekey])
      .map((d) => ({
        label: `${LABELS[d.transcodekey]}p`,
        height: LABELS[d.transcodekey],
        type: d.transcodekey.endsWith("mov") ? "video/quicktime" : "video/webm",
        src: d.src,
      }))
      .sort((a, b) => b.height - a.height),
  };
}

const only = process.argv[2];
const previous = existsSync("data/films.json") ? JSON.parse(readFileSync("data/films.json", "utf8")) : [];
const built = await Promise.all(
  films.map((film) => (only && film.slug !== only ? previous.find((p) => p.slug === film.slug) : build(film))),
);
writeFileSync("data/films.json", JSON.stringify(built.filter(Boolean), null, 1));
for (const film of built.filter(Boolean)) console.log(film.slug, film.stills.map((s) => `${s.width}x${s.height}`).join(" "), film.frames.count, "frames");
