"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="page grid min-h-[60dvh] content-center justify-items-start gap-5">
      <h1 className="title-type text-[clamp(2.2rem,5vw,4rem)]">This page did not load</h1>
      <p className="text-soft">Something went wrong on our side. Trying again often works.</p>
      <button type="button" onClick={reset} className="rounded-full bg-ink px-6 py-3 font-bold text-stage">Try again</button>
    </div>
  );
}
