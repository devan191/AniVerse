"use client";

import Link from "next/link";
import { useViewer } from "@/lib/viewer";

/** "Sign in", or the first letter of the person's name once they have. */
export function AccountLink() {
  const viewer = useViewer();
  if (viewer)
    return (
      <Link href="/library" prefetch={false} aria-label={`${viewer.name}, my list and account`} className="ml-1 grid size-11 place-items-center rounded-full bg-tint text-lg font-black text-black">
        {[...viewer.name][0]?.toUpperCase()}
      </Link>
    );
  return <Link href="/sign-in" prefetch={false} className="button button-main ml-1 min-h-11 px-5">Sign in</Link>;
}
