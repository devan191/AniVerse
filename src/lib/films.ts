import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Film } from "./types";

/**
 * The films that play here. Their pictures and licences were prepared by hand
 * (pipeline/build-films.mjs) and come with the code, so they stay in a file.
 */
const read = () => JSON.parse(readFileSync(join(process.cwd(), "data", "films.json"), "utf8")) as Film[];

/**
 * With LOCAL_VIDEO=1 films play from public/video/ instead of Wikimedia, so
 * development and tests never lean on a donated service.
 */
const localVideo = (film: Film): Film => ({
  ...film,
  sources: [480, 240]
    .filter((height) => existsSync(join(process.cwd(), "public", "video", `${film.slug}-${height}.webm`)))
    .map((height) => ({ label: `${height}p`, height, type: "video/webm", src: `/video/${film.slug}-${height}.webm` })),
});

let films: Film[] | undefined;
export const getFilms = () => (films ??= process.env.LOCAL_VIDEO === "1" ? read().map(localVideo) : read());
export const getFilm = (slug: string) => getFilms().find((film) => film.slug === slug);
