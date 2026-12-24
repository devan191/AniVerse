/**
 * Fetches what build-films.mjs needs from Wikimedia Commons into .cache/:
 * one modest local copy per film, plus a few full-size frames.
 *
 * Commons is a shared, donated service. Its robot policy (https://w.wiki/4wJS)
 * asks scripts to say who runs them, so set COMMONS_CONTACT to a web page or
 * address you are happy to share. This makes one request at a time, waits
 * between them, skips anything already in .cache/, and stops if refused.
 */
import { execFile } from "node:child_process";
import { createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { setTimeout as wait } from "node:timers/promises";
import { promisify } from "node:util";

const run = promisify(execFile);
const contact = process.env.COMMONS_CONTACT;
if (!contact) {
  console.error("Set COMMONS_CONTACT first. Commons refuses scripts that do not say who runs them.");
  process.exit(1);
}
const USER_AGENT = `aniverse-media-sync/0.1 (${contact})`;
const films = JSON.parse(readFileSync("content/films.json", "utf8"));
const pages = Object.values(JSON.parse(readFileSync("content/commons.json", "utf8")).query.pages);
mkdirSync(".cache/films", { recursive: true });
mkdirSync(".cache/frames", { recursive: true });

async function save(file, task) {
  if (existsSync(file)) return;
  try {
    await task();
    // ffmpeg can finish happily without writing a picture, so check.
    if (!existsSync(file) || statSync(file).size < 1000) throw new Error("nothing was saved");
  } catch (error) {
    rmSync(file, { force: true });
    console.error(`Stopped at ${file}: ${error.message.split("\n").slice(-3).join(" ")}`);
    process.exit(1);
  }
  console.log("saved", file);
  await wait(3000);
}

for (const film of films) {
  const meta = pages.find((page) => page.title === `File:${film.commons}`).videoinfo[0];
  const version = (key) => meta.derivatives.find((d) => d.transcodekey === key)?.src;
  const local = `.cache/films/${film.slug}.webm`;
  await save(local, async () => {
      const url = version("480p.vp9.webm") ?? version("240p.vp9.webm");
      const response = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
      if (!response.ok) throw new Error(String(response.status));
      await pipeline(Readable.fromWeb(response.body), createWriteStream(`${local}.part`));
      renameSync(`${local}.part`, local);
    });
  const large = version("1080p.vp9.webm") ?? meta.url;
  const remote = ["-y", "-loglevel", "error", "-user_agent", USER_AGENT];
  for (const [index, seconds] of film.stills.entries()) {
    const frame = `.cache/frames/${film.slug}-${index}.png`;
    await save(frame, () => run("ffmpeg", [...remote, "-ss", String(seconds), "-i", large, "-frames:v", "1", frame]));
  }
  const clip = `.cache/frames/${film.slug}-loop.webm`;
  if (film.loop)
    await save(clip, () =>
      run("ffmpeg", [...remote, "-ss", String(film.loop[0]), "-t", String(film.loop[1]), "-i", large, "-an", "-c", "copy", clip]));
}
