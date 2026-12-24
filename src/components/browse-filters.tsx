"use client";

import Form from "next/form";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * Applies filters as soon as one changes. Without JavaScript, the button does
 * it. On a slow device, a choice made before this code runs is submitted by
 * EarlyFilters instead of being lost.
 */
export function BrowseFilters({ children }: { children: ReactNode }) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { form.current!.dataset.ready = ""; }, []);
  return (
    <Form ref={form} action="/browse" scroll={false} data-early onChange={(event) => event.currentTarget.requestSubmit()} className="grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap">
      {children}
      <noscript><button className="button button-main">Show titles</button></noscript>
    </Form>
  );
}
