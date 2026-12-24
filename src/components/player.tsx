"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { clock } from "@/lib/format";
import { createPlaybackMeter, pickSource } from "@/lib/playback";
import { getProgress, saveProgress } from "@/lib/progress";
import type { Film, VideoSource } from "@/lib/types";

const PlaybackDetails = dynamic(() => import("./playback-details"), { ssr: false });
const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

type Props = { film: Pick<Film, "slug" | "title" | "sources" | "frames" | "duration">; still: ReactNode };

export function Player({ film, still }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const resumeAt = useRef<number | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [meter] = useState(() => createPlaybackMeter(() => performance.now()));

  const [source, setSource] = useState<VideoSource>();
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [time, setTime] = useState(0);
  const [loaded, setLoaded] = useState(0);
  const [duration, setDuration] = useState(film.duration);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [full, setFull] = useState(false);
  const [idle, setIdle] = useState(false);
  const [menu, setMenu] = useState(false);
  const [details, setDetails] = useState(false);
  const [preview, setPreview] = useState<{ at: number; x: number } | null>(null);

  // Choose a version once we know the screen, then start where they left off.
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const asked = Number(new URLSearchParams(location.search).get("t"));
    resumeAt.current = asked > 0 ? asked : (getProgress(film.slug)?.time ?? null);
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const choice = pickSource(
      film.sources,
      { height: innerHeight, pixelRatio: devicePixelRatio, saveData: connection?.saveData ?? false },
      (type) => element.canPlayType(type) !== "",
    );
    if (choice) {
      meter.play();
      setSource(choice);
    } else setFailed(true);
  }, [film, meter]);

  const play = useCallback(() => {
    const element = video.current;
    if (!element) return;
    meter.play();
    // Browsers may refuse to start sound without a click. The play button stays.
    element.play().catch((error: DOMException) => {
      setPlaying(false);
      // Waiting for a person is not slow playback, so start the clock again.
      if (error.name === "NotAllowedError") meter.blocked();
    });
  }, [meter]);

  const toggle = useCallback(() => {
    if (video.current?.paused) play();
    else video.current?.pause();
  }, [play]);

  const seek = useCallback((to: number) => {
    const element = video.current;
    if (!element) return;
    const end = Number.isFinite(element.duration) ? element.duration : film.duration;
    const next = Math.min(Math.max(0, to), end);
    if (element.readyState === 0) resumeAt.current = next;
    else element.currentTime = next;
    setTime(next);
  }, [film.duration]);

  const changeQuality = (next: VideoSource) => {
    const element = video.current;
    if (element && element.currentTime > 0) resumeAt.current = element.currentTime;
    setFailed(false);
    setSource(next);
    setMenu(false);
  };

  const toggleFull = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (stage.current?.requestFullscreen) void stage.current.requestFullscreen().catch(() => {});
    // iPhones only allow the video itself to go full screen.
    else (video.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null)?.webkitEnterFullscreen?.();
  }, []);

  const stir = useCallback(() => {
    setIdle(false);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setIdle(true), 2600);
  }, []);

  useEffect(() => {
    const onFull = () => setFull(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", onFull);
    return () => {
      document.removeEventListener("fullscreenchange", onFull);
      clearTimeout(hideTimer.current);
    };
  }, []);

  // Save the position now and then, and whenever someone leaves.
  useEffect(() => {
    const save = () => {
      const element = video.current;
      if (element && element.currentTime > 0) saveProgress(film.slug, element.currentTime, element.duration || film.duration);
    };
    const timer = setInterval(() => { if (!video.current?.paused) save(); }, 5000);
    addEventListener("pagehide", save);
    const element = video.current;
    element?.addEventListener("pause", save);
    return () => {
      save();
      clearInterval(timer);
      removeEventListener("pagehide", save);
      element?.removeEventListener("pause", save);
    };
  }, [film]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const element = video.current;
      const target = event.target as HTMLElement;
      if (!element || target.closest("[role=dialog]")) return;
      const onControl = target.closest("button, a, input, select") !== null;
      const actions: Record<string, () => void> = {
        k: toggle,
        j: () => seek(element.currentTime - 10),
        l: () => seek(element.currentTime + 10),
        f: toggleFull,
        m: () => { element.muted = !element.muted; },
        i: () => setDetails((d) => !d),
        // Keep the normal meaning of these keys on a focused control.
        ...(onControl
          ? {}
          : {
              " ": toggle,
              ArrowLeft: () => seek(element.currentTime - 5),
              ArrowRight: () => seek(element.currentTime + 5),
              ArrowUp: () => { element.volume = Math.min(1, element.volume + 0.1); },
              ArrowDown: () => { element.volume = Math.max(0, element.volume - 0.1); },
            }),
      };
      const action = actions[event.key.length === 1 ? event.key.toLowerCase() : event.key];
      if (!action) return;
      event.preventDefault();
      action();
      stir();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [seek, stir, toggle, toggleFull]);

  const hidden = playing && idle && !menu;
  const { frames } = film;
  const frame = preview ? Math.min(frames.count - 1, Math.floor(preview.at / frames.every)) : 0;

  return (
    <div
      ref={stage}
      data-theatre
      className={`relative flex h-dvh flex-col overflow-hidden bg-stage ${hidden ? "cursor-none" : ""}`}
      onPointerMove={stir}
      onPointerDown={stir}
      onFocus={stir}
    >
      <div className="absolute inset-0 grid place-items-center" onClick={toggle}>
        {!started && <div className="contents">{still}</div>}
        <video
          ref={video}
          src={source?.src}
          playsInline
          preload="metadata"
          aria-label={film.title}
          className={`col-start-1 row-start-1 size-full object-contain ${started ? "" : "opacity-0"}`}
          onLoadedMetadata={(event) => {
            const element = event.currentTarget;
            if (Number.isFinite(element.duration)) setDuration(element.duration);
            element.playbackRate = speed;
            if (resumeAt.current !== null) {
              element.currentTime = resumeAt.current;
              setTime(resumeAt.current);
              resumeAt.current = null;
            }
            play();
          }}
          onPlay={() => { setPlaying(true); stir(); }}
          onPause={() => setPlaying(false)}
          onPlaying={() => { meter.playing(); setBusy(false); setStarted(true); }}
          onWaiting={(event) => { meter.waiting(event.currentTarget.seeking); setBusy(true); }}
          onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
          onProgress={(event) => {
            const { buffered, currentTime } = event.currentTarget;
            for (let i = 0; i < buffered.length; i++)
              if (buffered.start(i) <= currentTime && buffered.end(i) >= currentTime) setLoaded(buffered.end(i));
          }}
          onVolumeChange={(event) => { setVolume(event.currentTarget.volume); setMuted(event.currentTarget.muted); }}
          onError={() => { if (source) { setFailed(true); setBusy(false); } }}
        />
      </div>

      <div className={`relative flex items-start justify-between p-4 transition-opacity duration-300 sm:p-6 ${hidden ? "opacity-0" : ""}`}>
        <Link href={`/title/${film.slug}`} className="flex min-h-11 items-center gap-3 rounded-full bg-stage py-2 pr-5 pl-4 font-bold">
          <Icon path="M15 5l-7 7 7 7" stroke />
          {film.title}
        </Link>
        {details && (
          <PlaybackDetails video={video} source={source} read={meter.read} onClose={() => setDetails(false)} />
        )}
      </div>

      <div className="pointer-events-none relative grid grow place-items-center">
        {failed ? (
          <div role="alert" className="pointer-events-auto max-w-md bg-raised p-6 text-center">
            <p className="text-lg font-bold">This video did not load</p>
            <p className="mt-1 text-soft">Check your connection, or try another quality.</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {film.sources.map((s) => (
                <button key={s.src} type="button" onClick={() => changeQuality(s)} className="min-h-11 rounded-full border border-line px-4 font-bold">
                  Play in {s.label}
                </button>
              ))}
            </div>
          </div>
        ) : busy && playing ? (
          <p role="status" className="rounded-full bg-stage px-4 py-2 font-bold">Loading</p>
        ) : (
          !playing && (
            <button type="button" onClick={play} aria-label={started ? "Resume" : `Play ${film.title}`} className="pointer-events-auto grid size-24 place-items-center rounded-full bg-ink text-stage transition-transform duration-200 active:scale-95">
              <svg viewBox="0 0 24 24" className="ml-1.5 size-11" fill="currentColor" aria-hidden><path d="M7 4v16l13-8z" /></svg>
            </button>
          )
        )}
      </div>

      <div className={`relative bg-stage px-4 pt-1 pb-3 transition-[opacity,translate] duration-300 sm:px-6 ${hidden ? "pointer-events-none translate-y-3 opacity-0" : ""}`}>
        <div
          className="relative"
          onPointerMove={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            const share = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
            const half = frames.width / 2;
            setPreview({ at: share * duration, x: Math.min(box.width - half, Math.max(half, share * box.width)) });
          }}
          onPointerLeave={() => setPreview(null)}
        >
          {preview && (
            <div className="pointer-events-none absolute bottom-9 -translate-x-1/2 text-center" style={{ left: preview.x }}>
              <div
                className="border-2 border-ink"
                style={{
                  width: frames.width,
                  height: frames.height,
                  boxSizing: "content-box",
                  backgroundImage: `url(${frames.src})`,
                  backgroundPosition: `-${(frame % frames.columns) * frames.width}px -${Math.floor(frame / frames.columns) * frames.height}px`,
                }}
              />
              <span className="mt-1 inline-block bg-stage px-2 text-sm font-bold tabular-nums">{clock(preview.at)}</span>
            </div>
          )}
          <input
            type="range"
            className="scrub"
            min={0}
            max={Math.floor(duration)}
            step={1}
            value={Math.floor(time)}
            onChange={(event) => seek(Number(event.target.value))}
            aria-label="Position in video"
            aria-valuetext={`${clock(time)} of ${clock(duration)}`}
            style={{ "--played": `${(time / duration) * 100}%`, "--loaded": `${(loaded / duration) * 100}%` } as CSSProperties}
          />
        </div>
        <div className="flex items-center gap-1 sm:gap-2">
          <Control label={playing ? "Pause" : "Play"} onClick={toggle}>
            <svg viewBox="0 0 24 24" className="size-6" fill="currentColor" aria-hidden>
              <path d={playing ? "M6 5h4v14H6zM14 5h4v14h-4z" : "M7 4v16l13-8z"} />
            </svg>
          </Control>
          <Control label="Back 10 seconds" onClick={() => seek((video.current?.currentTime ?? 0) - 10)}><span className="text-sm font-bold">−10</span></Control>
          <Control label="Forward 10 seconds" onClick={() => seek((video.current?.currentTime ?? 0) + 10)}><span className="text-sm font-bold">+10</span></Control>
          <Control label={muted ? "Unmute" : "Mute"} onClick={() => { if (video.current) video.current.muted = !muted; }}>
            <Icon stroke path={muted || volume === 0 ? "M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6" : "M4 9v6h4l5 4V5L8 9zM17 8.5a5 5 0 010 7M19.5 6a9 9 0 010 12"} />
          </Control>
          <input
            type="range" min={0} max={1} step={0.05} value={muted ? 0 : volume} aria-label="Volume"
            onChange={(event) => { if (video.current) { video.current.volume = Number(event.target.value); video.current.muted = false; } }}
            className="scrub hidden max-w-24 sm:block"
            style={{ "--played": `${(muted ? 0 : volume) * 100}%`, "--loaded": "0%" } as CSSProperties}
          />
          <p className="ml-2 grow text-sm font-bold whitespace-nowrap tabular-nums">{clock(time)} <span className="font-normal text-soft max-[430px]:hidden">/ {clock(duration)}</span></p>
          <div className="relative">
            <button type="button" aria-expanded={menu} aria-controls="player-settings" onClick={() => setMenu((m) => !m)} className="min-h-11 rounded-full px-3 text-sm font-bold hover:bg-raised">
              {source?.label ?? "Quality"}{speed !== 1 && `, ${speed}×`}
            </button>
            {menu && (
              <div
                id="player-settings"
                onKeyDown={(event) => { if (event.key === "Escape") setMenu(false); }}
                className="absolute right-0 bottom-13 w-60 rounded-lg bg-raised p-4 shadow-2xl"
              >
                <Choices legend="Quality" value={source?.src} options={film.sources.map((s) => ({ value: s.src, label: s.label }))}
                  onChange={(src) => { const next = film.sources.find((s) => s.src === src); if (next) changeQuality(next); }} />
                <Choices legend="Speed" value={String(speed)} options={SPEEDS.map((s) => ({ value: String(s), label: s === 1 ? "Normal" : `${s}×` }))}
                  onChange={(value) => { setSpeed(Number(value)); if (video.current) video.current.playbackRate = Number(value); }} />
              </div>
            )}
          </div>
          <Control className="hidden sm:grid" label="Picture in picture" onClick={() => {
            if (document.pictureInPictureElement) void document.exitPictureInPicture();
            else void video.current?.requestPictureInPicture?.().catch(() => {});
          }}>
            <Icon stroke path="M3 5h18v14H3zM12 12h6v4h-6z" />
          </Control>
          <Control label={full ? "Exit full screen" : "Full screen"} onClick={toggleFull}>
            <Icon stroke path={full ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"} />
          </Control>
        </div>
      </div>
    </div>
  );
}

function Icon({ path, stroke }: { path: string; stroke?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="size-5.5" aria-hidden fill={stroke ? "none" : "currentColor"} stroke={stroke ? "currentColor" : "none"} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d={path} />
    </svg>
  );
}

function Control({ label, onClick, children, className = "grid" }: { label: string; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className={`${className} size-11 shrink-0 place-items-center rounded-full hover:bg-raised`}>
      {children}
    </button>
  );
}

function Choices({ legend, value, options, onChange }: { legend: string; value: string | undefined; options: { value: string; label: string }[]; onChange: (value: string) => void }) {
  return (
    <fieldset className="mt-4 first:mt-0">
      <legend className="mb-2 text-sm text-soft">{legend}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => (
          <label key={option.value} className="cursor-pointer rounded-full border border-line px-3 py-1.5 text-sm font-bold has-checked:border-ink has-checked:bg-ink has-checked:text-stage has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-tint">
            <input type="radio" name={legend} className="sr-only" checked={value === option.value} onChange={() => onChange(option.value)} />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
