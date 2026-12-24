"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * A link that preloads its page when someone points at it or focuses it.
 * Next.js normally preloads every visible link, which on a page of posters
 * means dozens of downloads that nobody asked for.
 */
export function IntentLink(props: Omit<ComponentProps<typeof Link>, "prefetch">) {
  const [intent, setIntent] = useState(false);
  const show = () => setIntent(true);
  return <Link {...props} prefetch={intent ? null : false} onPointerEnter={show} onFocus={show} onTouchStart={show} />;
}
