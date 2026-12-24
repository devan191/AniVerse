import type { VideoSource } from "./types";

/**
 * Picks the version to start with: sharp enough for the screen, never larger,
 * and modest for anyone saving data.
 */
export function pickSource(
  sources: VideoSource[],
  screen: { height: number; pixelRatio: number; saveData: boolean },
  canPlay: (type: string) => boolean,
): VideoSource | undefined {
  const playable = sources.filter((s) => canPlay(s.type)).sort((a, b) => b.height - a.height);
  // Every browser we support plays WebM; the older format is only a backup.
  const modern = playable.filter((s) => s.type === "video/webm");
  const pool = modern.length ? modern : playable;
  if (screen.saveData) return pool.at(-1);
  const wanted = screen.height * Math.min(screen.pixelRatio, 2);
  // The smallest version that still covers most of the screen.
  return [...pool].reverse().find((s) => s.height >= wanted * 0.6) ?? pool[0];
}

/** Records how long playback took to start and how often it stalled. */
export function createPlaybackMeter(now: () => number) {
  let asked: number | undefined;
  let startup: number | undefined;
  let stalledAt: number | undefined;
  let stalls = 0;
  let stalledFor = 0;
  return {
    play() {
      if (startup === undefined) asked ??= now();
    },
    /** The browser wants a click first. */
    blocked() {
      if (startup === undefined) asked = undefined;
    },
    playing() {
      if (startup === undefined && asked !== undefined) startup = now() - asked;
      if (stalledAt !== undefined) {
        stalledFor += now() - stalledAt;
        stalledAt = undefined;
      }
    },
    /** Ignores the first load and pauses caused by seeking. */
    waiting(seeking: boolean) {
      if (startup === undefined || seeking || stalledAt !== undefined) return;
      stalls += 1;
      stalledAt = now();
    },
    read: () => ({ startup, stalls, stalledFor }),
  };
}
