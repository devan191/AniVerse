<div align="center">

<a href="https://ani-verse-xi.vercel.app"><img src="docs/images/banner.svg" width="100%" alt="AniVerse. Everything there is to know about an anime, on one page."></a>

<br>

**Scores from every corner of the internet. Every season in order. Where to watch it, free or paid.**<br>
More than 4,400 anime in a catalogue that updates itself, day and night.

<h3><a href="https://ani-verse-xi.vercel.app">▶ Open AniVerse</a></h3>

[![Tests](https://github.com/devan191/AniVerse/actions/workflows/ci.yml/badge.svg)](https://github.com/devan191/AniVerse/actions/workflows/ci.yml)
[![Catalogue updates](https://github.com/devan191/AniVerse/actions/workflows/sync.yml/badge.svg)](https://github.com/devan191/AniVerse/actions/workflows/sync.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs&logoColor=fff)
![React 19](https://img.shields.io/badge/React-19-087ea4?logo=react&logoColor=fff)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=fff)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169e1?logo=postgresql&logoColor=fff)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-0e7490?logo=tailwindcss&logoColor=fff)

[Take the tour](#take-the-tour) &nbsp;&nbsp; [Under the hood](#under-the-hood) &nbsp;&nbsp; [Where the data comes from](#where-the-data-comes-from) &nbsp;&nbsp; [Run it yourself](#run-it-yourself)

<br>

<a href="https://ani-verse-xi.vercel.app">
<picture>
<source media="(prefers-reduced-motion: reduce)" srcset="docs/images/tour-still.webp">
<img src="docs/images/tour.webp" width="100%" alt="A short tour: the opening carousel changes colour with each anime, posters tilt under the pointer, and an anime page opens with its ratings and release timeline.">
</picture>
</a>

</div>

## Take the tour

### Every page is lit by its own artwork

The stage is always black, like a cinema. The colour comes from the anime: AniVerse samples each poster and lets it light
the page, from the glow behind the title to the bars in the vote chart. *Your Name* is sky blue, *Frieren* is meadow green, and
*Cowboy Bebop* burns red.

<p align="center"><img src="docs/images/colours.webp" width="100%" alt="Five anime pages on phones, each glowing in the colours of its poster: Cowboy Bebop, Frieren, One Piece, Your Name and Jujutsu Kaisen."></p>

### What does everyone think of it?

One site's score is an opinion. AniVerse puts them side by side, each on its own scale and with its number of votes where the
site gives one: **AniVerse members, Kitsu, Anime News Network, IMDb, Rotten Tomatoes and Metacritic**, wherever a score is
known. Critics' reviews are a click away.

<p align="center"><img src="docs/images/ratings.webp" width="100%" alt="Death Note's ratings on Kitsu, IMDb and Anime News Network, with a chart of how members voted."></p>

### In what order do I watch this?

The release timeline lines up every season, film and special. The gap between two of them grows with the time fans had to wait.

<p align="center"><img src="docs/images/timeline.webp" width="100%" alt="Attack on Titan's release timeline from 2013, with the months between each part."></p>

### And everything else

<table>
<tr>
<td width="50%" valign="top">
<img src="docs/images/title.webp" alt="The page of Frieren: Beyond Journey's End, with links to where it can be watched.">
<br><b>Where to watch</b><br>
Links to Crunchyroll, Netflix, Hulu, Tubi and more, with languages where they are known. Official trailers play on the page.
</td>
<td width="50%" valign="top">
<img src="docs/images/calendar.webp" alt="The release calendar, with the week's shows and what is on the way.">
<br><b>Release calendar</b><br>
What airs on each day of this week, and what is coming in the next months.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/images/episodes.webp" alt="Episodes and characters of Chainsaw Man.">
<br><b>Episodes and cast</b><br>
More than 77,000 episodes with dates, and characters with their Japanese and English voices.
</td>
<td width="50%" valign="top">
<img src="docs/images/search.webp" alt="Searching for fate stay night.">
<br><b>Search that forgives</b><br>
English, romaji or 日本語, with or without the punctuation. Press <kbd>/</kbd> or <kbd>Ctrl</kbd> <kbd>K</kbd> anywhere.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src="docs/images/browse.webp" alt="Browsing 4,460 titles with filters.">
<br><b>Browse</b><br>
Filter by genre, format, status, decade and streaming service.
</td>
<td width="50%" valign="top">
<img src="docs/images/player.webp" alt="Wing It! playing in the AniVerse player.">
<br><b>Free films, right here</b><br>
Ten openly licensed animations, from 1925 to 2023, in a player built for AniVerse. Still: <i>Wing It!</i>, Blender Studio, CC BY 4.0.
</td>
</tr>
</table>

**Join in.** Rate anime out of ten, write reviews, discuss each episode with spoilers hidden, and keep a list of what you
are watching. Reports, a moderators' page and community rules keep it friendly.

## Under the hood

Pages are built ahead and kept close to visitors. A separate updater looks for news and rebuilds only the pages that changed.

```mermaid
flowchart LR
  subgraph sources [" Open sources "]
    direction TB
    K[Kitsu]
    O[anime-offline-database]
    W[Wikidata]
    A[Anime News Network]
  end
  subgraph actions [" GitHub Actions "]
    S["Updater<br/>every 3 hours, and once a day"]
  end
  subgraph vercel [" Vercel "]
    C[("CDN<br/>pages and artwork")]
    N["Next.js 16<br/>React Server Components"]
  end
  D[("PostgreSQL<br/>on Neon")]
  V((Visitor))

  sources --> S
  S -- "only what changed" --> D
  S -- "which pages are old" --> N
  V <--> C
  C <-- "not kept yet" --> N
  V -- "ratings, reviews, lists" --> N
  N <--> D

  classDef hot fill:#ff4a2e,stroke:#ff4a2e,color:#000
  classDef cool fill:#17171a,stroke:#ffc83d,color:#f5f5f7
  class S,V hot
  class K,O,W,A,C,N,D cool
```

**It runs itself.** Shows on air are checked every three hours and the rest of the catalogue through the week. New anime,
episodes, dates and scores appear without anyone adding them.

**It doubts what it is told.** If many anime are suddenly missing from Kitsu, or have lost most of their votes, the update
stops and changes nothing. If another source is down, its last answer stays.

**Nobody waits for an update.** While a changed page is rebuilt, visitors get the previous one at once.

**It costs nothing to run.** Hosting, database, updates and tests all fit in free plans.

The full story, with the database design, security and the price of every decision, is in **[Architecture](docs/ARCHITECTURE.md)**.

### Fast on a slow phone

Lighthouse on GitHub's servers, imitating a phone on slow 4G. Every pull request must stay within these limits: a score of at
least 80, a steady page and full marks for accessibility.

| Page | Performance | Main picture shown |
| --- | :---: | :---: |
| Film | **100** | 1.6 s |
| Anime page | **100** | 1.7 s |
| Home | **99** | 1.9 s |
| Browse | **93** | 3.2 s |

How it got there, with before and after, is in the [performance notes](docs/PERFORMANCE.md).

### Built with

| | |
| --- | --- |
| **Interface** | Next.js 16, React 19, TypeScript, Tailwind CSS 4 |
| **Data** | PostgreSQL on Neon, Drizzle ORM, Zod. PGlite runs a real PostgreSQL inside the app for development and tests |
| **Accounts** | Better Auth, with hashed passwords, rate limits and one-time reset links |
| **Delivery** | Vercel and its CDN, GitHub Actions for tests and updates |
| **Quality** | Vitest, Playwright on desktop and phone sizes, axe for accessibility, Lighthouse CI for speed |

## Where the data comes from

| Source | What it brings | Terms |
| --- | --- | --- |
| [Kitsu](https://kitsu.app) | Synopses, dates, episodes, cast, artwork, members' votes, trailers, streaming links | Public API |
| [anime-offline-database](https://github.com/manami-project/anime-offline-database) | Studios, genres, relations, an average of several databases' scores | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| [Anime News Network](https://www.animenewsnetwork.com/) | Readers' scores and critics' reviews | Public API, with a link on every page that uses it |
| [Wikidata](https://www.wikidata.org/) | IMDb, Rotten Tomatoes and Metacritic scores, more titles and links | CC0 |
| [Blender Studio](https://studio.blender.org/), [Morevna Project](https://morevnaproject.org/) and [Wikimedia Commons](https://commons.wikimedia.org/) | The ten free films | Creative Commons or public domain |

AniList and MyAnimeList are linked, not copied. Pirate sites are never linked.

## Run it yourself

You need [Node](https://nodejs.org) 22.15 or newer, and nothing else. The database and the catalogue come with the code.

```
git clone https://github.com/devan191/AniVerse.git
cd AniVerse
npm install
npm run dev
```

Then open http://localhost:3000. The very first visit takes about 15 seconds, while the catalogue is unpacked.

<details>
<summary><b>Update the catalogue</b></summary>
<br>

Stop the server first, because only one program at a time can use the built-in database.

| Command | What it updates | Takes about |
| --- | --- | --- |
| `npm run sync -- airing` | Shows on air: episodes, dates, scores | 1 minute |
| `npm run sync -- daily` | New anime, premieres, endings, every site's scores, and a seventh of the rest | 5 minutes |
| `npm run sync -- full` | Everything | 15 minutes |

`npm run db:snapshot` saves the result to `data/` for new checkouts, tests and builds.

</details>

<details>
<summary><b>Settings, mail, moderators and films</b></summary>
<br>

- `.env.example` lists every setting. Without `DATABASE_URL` the app keeps its own PostgreSQL database in `.data/`.
- Mail is saved in `.data/mail/` while developing, so a password reset can be tried without a mail server.
- To open the moderators' page, sign up, put that email in `MODERATOR_EMAILS` in `.env.local` and restart. The link is under
  Account on "My list".
- Films play from Wikimedia Commons. To work without leaning on Commons, put copies in `public/video/` as
  `<slug>-480.webm` and set `LOCAL_VIDEO=1` in `.env.development.local`.

</details>

<details>
<summary><b>Run the checks</b></summary>
<br>

| Command | What it does |
| --- | --- |
| `npm run typecheck`, `npm run lint` | Types and lint |
| `npm test` | Unit and database tests, including checks on the data we ship |
| `npm run build` then `npm run test:e2e` | Browser tests on desktop and phone sizes, with accessibility checks |
| `npm run build` then `npx lhci autorun` | Speed limits |

GitHub Actions runs all of these on every pull request.

</details>

<details>
<summary><b>Put it online</b></summary>
<br>

1. On Vercel, import the project and connect a Neon database to it (Storage). That sets `DATABASE_URL`. Every release
   prepares the tables and fills an empty catalogue (`vercel.json`). Both run in Singapore, to be close to each other.
2. Set `BETTER_AUTH_SECRET` and `SYNC_SECRET`, and the optional settings in `.env.example`.
3. On GitHub, add the secrets `DATABASE_URL` and `SYNC_SECRET` and the variable `SITE_URL`. Updates then run every three hours
   and once a day (`.github/workflows/sync.yml`). GitHub pauses them after 60 days without activity in
   the project; one click on the Actions page starts them again.

</details>

<details>
<summary><b>Find your way around the code</b></summary>
<br>

| Path | What is there |
| --- | --- |
| `src/app` | Pages. `(site)` has the header and footer; `watch` is the player |
| `src/components` | Interface parts, including the player |
| `src/lib/catalog.ts`, `src/lib/community.ts` | The only code that reads the catalogue, and what people wrote |
| `src/db`, `drizzle` | Database tables and migrations |
| `pipeline` | `sync.ts` keeps the catalogue up to date. The others prepare films and fonts |
| `content/featured.json` | Corrections for the carousel: shorter names, and where to crop |
| `content/films.json` | The films, written by hand: synopsis, credits, chosen stills |
| `docs` | [Architecture](docs/ARCHITECTURE.md), [plan](docs/REVAMP_PLAN.md) and [performance notes](docs/PERFORMANCE.md) |

</details>

## Licences and thanks

Posters, banners, stills and character art belong to their studios and publishers, and are shown to identify each title.
AniVerse is a personal project and is not connected to any studio or streaming service.

The catalogue is adapted from [anime-offline-database](https://github.com/manami-project/anime-offline-database) and shared
under the [Open Database Licence](https://opendatacommons.org/licenses/odbl/1-0/). Every film and font is credited on the
[credits page](https://ani-verse-xi.vercel.app/credits). Thank you to the volunteers behind all of these.

<div align="center">
<br>
<h3><a href="https://ani-verse-xi.vercel.app">Find your next anime</a></h3>
Designed and built by <a href="https://github.com/devan191">devan191</a>
</div>
