"use client";

import { clock } from "@/lib/format";
import { useProgress } from "@/lib/progress";

/** A thin line over a film's picture showing how far this visitor got. */
export function WatchedBar({ slug }: { slug: string }) {
  const progress = useProgress(slug);
  if (!progress) return null;
  return (
    <span className="absolute inset-x-0 bottom-0 h-1.5 bg-stage">
      <span className="block h-full bg-alert" style={{ width: `${(progress.time / progress.duration) * 100}%` }} />
      <span className="sr-only">Stopped at {clock(progress.time)}</span>
    </span>
  );
}

/** Says "Resume from 2:31" once there is something to resume. */
export function PlayLabel({ slug, children }: { slug: string; children: string }) {
  const progress = useProgress(slug);
  return progress ? `Resume from ${clock(progress.time)}` : children;
}
