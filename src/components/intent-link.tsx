"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * A link that preloads its page when someone points at it or focuses it.
 * Next.js normally preloads every visible link, which on a page of posters
 * means dozens of downloads that nobody asked for.
 * "whole" also preloads a page that is made afresh for every visit.
 */
export function IntentLink({ whole, ...props }: Omit<ComponentProps<typeof Link>, "prefetch"> & { whole?: boolean }) {
  const [intent, setIntent] = useState(false);
  const show = () => setIntent(true);
  return <Link {...props} prefetch={intent ? whole || null : false} onPointerEnter={show} onFocus={show} onTouchStart={show} />;
}
