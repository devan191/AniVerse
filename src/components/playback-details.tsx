"use client";

import { useEffect, useState, type RefObject } from "react";
import type { VideoSource } from "@/lib/types";

type Reading = { startup?: number; stalls: number; stalledFor: number };
type Props = {
  video: RefObject<HTMLVideoElement | null>;
  source: VideoSource | undefined;
  read: () => Reading;
  onClose: () => void;
};

/** Live playback figures, opened with the I key. */
export default function PlaybackDetails({ video, source, read, onClose }: Props) {
  const [now, setNow] = useState<Reading & { ahead: number; dropped: number }>();
  useEffect(() => {
    const sample = () => {
      const element = video.current;
      if (!element) return;
      const { buffered, currentTime } = element;
      const ahead = buffered.length ? Math.max(0, buffered.end(buffered.length - 1) - currentTime) : 0;
      setNow({ ...read(), ahead, dropped: element.getVideoPlaybackQuality?.().droppedVideoFrames ?? 0 });
    };
    const timer = setInterval(sample, 500);
    return () => clearInterval(timer);
  }, [video, read]);
  const rows: [string, string][] = [
    ["Quality", source?.label ?? "Choosing"],
    ["Time to start", now?.startup === undefined ? "Not started" : `${(now.startup / 1000).toFixed(2)} s`],
    ["Stalls", now ? `${now.stalls} (${(now.stalledFor / 1000).toFixed(1)} s)` : "0"],
    ["Loaded ahead", now ? `${now.ahead.toFixed(0)} s` : "0 s"],
    ["Dropped frames", String(now?.dropped ?? 0)],
  ];
  return (
    <section aria-label="Playback details" className="w-64 rounded-lg bg-raised p-4 text-sm">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">Playback details</h2>
        <button type="button" onClick={onClose} className="-m-2 min-h-11 px-2 text-tint">Close</button>
      </div>
      <dl className="mt-1 grid grid-cols-[1fr_auto] gap-y-1">
        {rows.map(([name, value]) => (
          <div key={name} className="contents"><dt className="text-soft">{name}</dt><dd className="text-right font-bold tabular-nums">{value}</dd></div>
        ))}
      </dl>
    </section>
  );
}
