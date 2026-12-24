"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { SearchResult } from "@/lib/catalog";
import { Score } from "./score";

type State = { query: string; results: SearchResult[]; failed?: boolean };

export default function SearchDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [state, setState] = useState<State>({ query: "", results: [] });
  const [active, setActive] = useState(0);
  const text = query.trim();

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  useEffect(() => {
    if (!text) return;
    const request = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(text)}`, { signal: request.signal });
        if (!response.ok) throw new Error(String(response.status));
        setState({ query: text, results: (await response.json()) as SearchResult[] });
        setActive(0);
      } catch {
        if (!request.signal.aborted) setState({ query: text, results: [], failed: true });
      }
    }, 140);
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [text]);

  const results = text ? state.results : [];
  const settled = text !== "" && state.query === text;
  const go = (result: SearchResult | undefined) => {
    if (!result) return;
    dialog.current?.close();
    router.push(`/title/${result.slug}`);
  };

  return (
    <dialog
      ref={dialog}
      aria-label="Search"
      onClose={onClose}
      onClick={(event) => { if (event.target === dialog.current) dialog.current.close(); }}
      className="mx-auto mt-[9dvh] w-[min(100%-2rem,44rem)] max-w-none overflow-hidden rounded-2xl bg-panel p-0 text-ink shadow-2xl backdrop:bg-black/75"
    >
      <div className="flex items-center gap-2 border-b border-line pr-2 pl-5">
        <input
          autoFocus
          type="search"
          role="combobox"
          aria-label="Search anime by title"
          aria-expanded={results.length > 0}
          aria-controls="search-results"
          aria-activedescendant={results[active] ? `result-${active}` : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder="Title in English or Japanese"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") setActive((a) => Math.min(a + 1, results.length - 1));
            else if (event.key === "ArrowUp") setActive((a) => Math.max(a - 1, 0));
            else if (event.key === "Enter") go(results[active]);
            else return;
            event.preventDefault();
          }}
          className="h-16 min-w-0 grow bg-transparent text-xl font-bold outline-none placeholder:font-normal placeholder:text-soft [&::-webkit-search-cancel-button]:hidden"
        />
        <button type="button" onClick={() => dialog.current?.close()} className="min-h-11 rounded-full px-3 text-soft hover:text-ink">Close</button>
      </div>
      <ul id="search-results" role="listbox" aria-label="Results" className="max-h-[62dvh] overflow-y-auto p-2 empty:hidden">
        {results.map((result, index) => (
          <li
            key={result.slug}
            id={`result-${index}`}
            role="option"
            aria-selected={index === active}
            onPointerMove={() => setActive(index)}
            onClick={() => go(result)}
            className="flex cursor-pointer items-center gap-4 rounded-xl p-2 pr-4 aria-selected:bg-white/14"
          >
            { }
            <img src={result.poster} alt="" width={284} height={402} className="aspect-[5/7] w-11 shrink-0 rounded-md bg-raised object-cover" />
            <span className="min-w-0 grow leading-snug">
              <span className="block font-bold">{result.title}</span>
              {result.native && result.native.toLowerCase() !== result.title.toLowerCase() && <span lang="ja" className="block truncate text-sm text-soft">{result.native}</span>}
            </span>
            <Score value={result.score} />
            <span className="w-20 text-right text-sm text-soft tabular-nums"><span className="block">{result.year}</span>{result.type}</span>
          </li>
        ))}
      </ul>
      <p role="status" className={settled && results.length ? "sr-only" : "px-5 py-6 text-soft"}>
        {!text
          ? "Start typing a title."
          : !settled
            ? "Searching"
            : state.failed
              ? "Search is not responding. Check your connection and type again."
              : results.length
                ? `${results.length} results`
                : `Nothing called “${text}” is in the catalogue. Try the Japanese title or fewer words.`}
      </p>
    </dialog>
  );
}
