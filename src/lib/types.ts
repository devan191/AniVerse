export type Genre =
  | "Action" | "Adventure" | "Comedy" | "Drama" | "Fantasy" | "Historical" | "Horror" | "Mecha"
  | "Music" | "Mystery" | "Psychological" | "Romance" | "Sci-fi" | "Slice of life" | "Sports" | "Supernatural";

export type AnimeType = "TV" | "MOVIE" | "OVA" | "ONA" | "SPECIAL" | "UNKNOWN";
export type AnimeStatus = "FINISHED" | "ONGOING" | "UPCOMING" | "UNKNOWN";
export type AnimeSeason = "WINTER" | "SPRING" | "SUMMER" | "FALL";

/** Hue and strength of the colour a poster is remembered by. */
export type Color = [hue: number, chroma: number];

/** What cards, shelves and search need. */
export type Anime = {
  id: number;
  slug: string;
  title: string;
  romaji: string;
  native: string | null;
  type: AnimeType;
  status: AnimeStatus;
  year: number | null;
  /** First release, as YYYY-MM-DD. */
  start: string | null;
  episodes: number | null;
  minutes: number | null;
  /** Average out of 10 from Kitsu's members, and how many voted. */
  score: number | null;
  votes: number;
  popularity: number;
  /** The day in Japan when the next episode airs, if known. */
  next: string | null;
  genres: Genre[];
  studio: string | null;
  services: string[];
  blurb: string;
  /** YouTube video ID of the official trailer. */
  trailer: string | null;
  /** Paths on the artwork server: 284, 390 and 550 pixels wide. */
  poster: [string, string, string];
  /** Wide art, 1680 and 3360 pixels wide, and the file it was made from. */
  cover: [string, string, string] | null;
  color: Color | null;
};

export type Related = {
  slug: string | null;
  title: string;
  date: string | null;
  type: AnimeType;
  episodes: number | null;
  /** Missing when it is not in the catalogue. */
  poster: string[] | null;
  color: Color | null;
};
export type CastMember = { name: string; main: boolean; image: string | null; ja: string | null; en: string | null };
export type WatchLink = { service: string; url: string; cost: "free" | "subscription"; subs: string[]; dubs: string[] };
export type Episode = {
  number: number;
  title: string | null;
  date: string | null;
  minutes: number | null;
  synopsis: string | null;
  image: string | null;
};

/** What another site's audience or critics think, on that site's own scale. */
export type OutsideScore = { site: string; url: string; value: number; outOf: 10 | 100; votes: number | null; /** When it was last checked. */ date: string | null };
export type OutsideLink = { site: string; url: string };

/** Everything else about an anime, read only for its own page. */
export type AnimeDetails = {
  synopsis: string;
  synopsisSource: string | null;
  end: string | null;
  season: AnimeSeason | null;
  age: string | null;
  ageNote: string | null;
  studios: string[];
  producers: string[];
  synonyms: string[];
  /** Votes for 1, 2, 3 and so on up to 10. */
  voteCounts: number[];
  scores: OutsideScore[];
  /** Pages about it on sites whose scores we may not repeat, or do not have. */
  pages: OutsideLink[];
  /** Reviews at Anime News Network, and its entry there, which its terms ask us to link to. */
  critics: { title: string; url: string }[];
  criticsUrl: string | null;
  scoreRank: number | null;
  fans: number;
  favourites: number;
  watch: WatchLink[];
  related: Related[];
  cast: CastMember[];
  episodeList: Episode[];
};

/** A picture prepared by pipeline/build-films.mjs. */
export type StillImage = {
  base: string;
  widths: number[];
  width: number;
  height: number;
  color: string;
};

export type VideoSource = { label: string; height: number; type: string; src: string };

/** A film we are licensed to play on this site. */
export type Film = {
  slug: string;
  title: string;
  native: string | null;
  year: number;
  maker: string;
  synopsis: string;
  sound: "Silent" | "No dialogue" | "English";
  duration: number;
  licence: { name: string; url: string };
  credit: string;
  sourceUrl: string;
  stills: StillImage[];
  loop: { webm: string; mp4: string } | null;
  frames: { src: string; columns: number; count: number; every: number; width: number; height: number };
  sources: VideoSource[];
};
