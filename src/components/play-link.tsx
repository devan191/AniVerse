import { IntentLink } from "./intent-link";
import { PlayLabel } from "./watched-bar";

export function PlayLink({ slug, children }: { slug: string; children: string }) {
  return (
    <IntentLink href={`/watch/${slug}`} className="inline-flex min-h-14 items-center gap-3 rounded-full bg-ink py-3 pr-7 pl-5 text-lg font-bold text-stage transition-transform duration-200 active:scale-97">
      <svg viewBox="0 0 24 24" className="size-6" fill="currentColor" aria-hidden><path d="M7 4v16l13-8z" /></svg>
      <PlayLabel slug={slug}>{children}</PlayLabel>
    </IntentLink>
  );
}
