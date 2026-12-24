/** Lower case without accents, so that "Pokemon" finds "Pokémon". */
export const fold = (text: string) => text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export const minutes = (seconds: number) => `${Math.max(1, Math.round(seconds / 60))} min`;

export function clock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rest = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${rest}` : `${m}:${rest}`;
}

const TYPES: Record<string, string> = {
  TV: "Series", MOVIE: "Film", OVA: "OVA", ONA: "Web series", SPECIAL: "Special", UNKNOWN: "Anime",
};
export const typeName = (type: string) => TYPES[type] ?? "Anime";

export const episodeCount = (count: number) => (count === 1 ? "1 episode" : `${count} episodes`);

const DAY: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" };
/** "2023-09-29" becomes "29 Sep 2023". A lone year stays as it is. */
export const day = (date: string) => (date.length < 8 ? date : new Date(`${date.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", DAY));
export const month = (date: string) =>
  date.length < 7 ? date : new Date(`${date.slice(0, 7)}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

/** 10213 becomes "10K". */
export const compact = (value: number) => new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(value);

export function ago(date: string | Date, now = Date.now()) {
  const seconds = Math.round((now - new Date(date).getTime()) / 1000);
  const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  for (const [unit, size] of [["year", 31_536_000], ["month", 2_592_000], ["day", 86_400], ["hour", 3600], ["minute", 60]] as const)
    if (seconds >= size) return relative.format(-Math.floor(seconds / size), unit);
  return "just now";
}
