"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

type Day = { name: string; date: number; count: number; list: ReactNode };

/** The week as one strip of days. Only the chosen day's shows are on screen. */
export function Week({ days, today }: { days: Day[]; today: number }) {
  const [chosen, setChosen] = useState(today);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const step = (event: KeyboardEvent) => {
    const next = { ArrowRight: (chosen + 1) % 7, ArrowLeft: (chosen + 6) % 7, Home: 0, End: 6 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setChosen(next);
    tabs.current[next]?.focus();
  };
  return (
    <>
      <div role="tablist" aria-label="Day of the week" onKeyDown={step} className="grid grid-cols-7 gap-1 rounded-2xl bg-white/8 p-1 md:gap-1.5 md:p-1.5">
        {days.map(({ name, date, count }, i) => (
          <button
            key={name}
            ref={(tab) => { tabs.current[i] = tab; }}
            type="button"
            role="tab"
            id={`tab-${name}`}
            aria-controls={`day-${name}`}
            aria-selected={i === chosen}
            aria-label={`${name} ${date}${i === today ? ", today" : ""}, ${count} shows`}
            tabIndex={i === chosen ? 0 : -1}
            onClick={() => setChosen(i)}
            className="flex min-h-14 flex-col items-center justify-center rounded-xl leading-tight font-bold transition-colors hover:bg-white/12 aria-selected:bg-ink aria-selected:text-black md:flex-row md:gap-2"
          >
            <span className="text-sm md:text-base"><span className="lg:hidden">{name.slice(0, 3)}</span><span className="hidden lg:inline">{name}</span></span>
            <span className="text-lg font-black tabular-nums md:text-base">{date}</span>
            {i === today && <span aria-hidden className={`h-1 w-4 rounded-full md:size-2 ${i === chosen ? "bg-black" : "bg-star"}`} />}
          </button>
        ))}
      </div>
      {days.map(({ name, list }, i) => (
        <div key={name} role="tabpanel" id={`day-${name}`} aria-labelledby={`tab-${name}`} hidden={i !== chosen} className="mt-4">{list}</div>
      ))}
    </>
  );
}
