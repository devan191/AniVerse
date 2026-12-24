"use client";

import { useSyncExternalStore } from "react";

/** Where someone stopped watching, kept in their own browser. */
export type Progress = { time: number; duration: number; at: number };

const KEY = "aniverse:progress";
const EVENT = "aniverse:progress";
let raw: string | null = null;
let parsed: Record<string, Progress> = {};

function read(): Record<string, Progress> {
  try {
    const next = localStorage.getItem(KEY);
    if (next !== raw) {
      raw = next;
      parsed = next ? (JSON.parse(next) as Record<string, Progress>) : {};
    }
  } catch {
    // Storage can be blocked or hold something unreadable. Start fresh.
    parsed = {};
  }
  return parsed;
}

export const getProgress = (slug: string): Progress | undefined => read()[slug];

export function saveProgress(slug: string, time: number, duration: number) {
  const all = { ...read() };
  // Watched to the end (or barely started) means there is nothing to resume.
  if (time < 5 || duration - time < 10) delete all[slug];
  else all[slug] = { time, duration, at: Date.now() };
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    return;
  }
  dispatchEvent(new Event(EVENT));
}

function subscribe(notify: () => void) {
  addEventListener(EVENT, notify);
  addEventListener("storage", notify);
  return () => {
    removeEventListener(EVENT, notify);
    removeEventListener("storage", notify);
  };
}

export const useProgress = (slug: string) =>
  useSyncExternalStore(subscribe, () => read()[slug], () => undefined);
