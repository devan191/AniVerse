"use client";

import { useSyncExternalStore } from "react";

export type Viewer = { id: string; name: string };

/**
 * Who is signed in, remembered in this browser so pages can stay static and
 * visitors without an account never cost a request. It only decides what to
 * show. The server checks the real session every time something is saved.
 */
const KEY = "aniverse:viewer";
const EVENT = "viewer-changed";
let raw: string | null = null;
let viewer: Viewer | null = null;

const read = () => {
  const now = localStorage.getItem(KEY);
  if (now !== raw) {
    raw = now;
    try { viewer = now ? (JSON.parse(now) as Viewer) : null; } catch { viewer = null; }
  }
  return viewer;
};
const subscribe = (notify: () => void) => {
  addEventListener("storage", notify);
  addEventListener(EVENT, notify);
  return () => { removeEventListener("storage", notify); removeEventListener(EVENT, notify); };
};

export const useViewer = () => useSyncExternalStore(subscribe, read, () => null);
export function rememberViewer(next: Viewer | null) {
  if (next) localStorage.setItem(KEY, JSON.stringify({ id: next.id, name: next.name }));
  else localStorage.removeItem(KEY);
  dispatchEvent(new Event(EVENT));
}
