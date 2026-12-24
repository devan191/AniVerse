"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { decide, setBlocked, type Result } from "@/app/actions";

type Action = { name: string; main?: boolean; confirm?: string; work: () => Promise<Result> };

function Buttons({ actions }: { actions: Action[] }) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      {actions.map(({ name, main, confirm: question, work }) => (
        <button
          key={name}
          type="button"
          disabled={busy}
          className={`button min-h-10 px-4 text-sm ${main ? "button-main" : "button-quiet"}`}
          onClick={() => {
            if (question && !confirm(question)) return;
            start(async () => {
              const result = await work().catch(() => ({ ok: false as const, error: "That was not saved. Check your connection and try again." }));
              setError(result.ok ? null : result.error);
              if (result.ok) router.refresh();
            });
          }}
        >
          {name}
        </button>
      ))}
      {error && <p role="alert" className="text-sm text-alert">{error}</p>}
    </div>
  );
}

type Subject = { kind: "review" | "comment"; id: string; authorId: string; author: string; blocked: boolean };

export function Decide({ kind, id, authorId, author, blocked }: Subject) {
  return (
    <Buttons
      actions={[
        { name: `Hide ${kind}`, main: true, work: () => decide({ kind, id, hide: true }) },
        { name: "Leave it up", work: () => decide({ kind, id, hide: false }) },
        ...(blocked ? [] : [{ name: `Hide it and block ${author}`, confirm: `Stop ${author} from posting? You can undo this.`, work: async () => {
          const result = await setBlocked(authorId, true);
          return result.ok ? decide({ kind, id, hide: true }) : result;
        } }]),
      ]}
    />
  );
}
export const Restore = ({ kind, id }: Pick<Subject, "kind" | "id">) => <Buttons actions={[{ name: "Show again", work: () => decide({ kind, id, hide: false }) }]} />;
export const Unblock = ({ id }: { id: string }) => <Buttons actions={[{ name: "Let them post again", work: () => setBlocked(id, false) }]} />;
