# AniVerse

Everything there is to know about an anime on one page: scores, reviews, discussion, trailers, episodes, cast, the order it
all came out in, and where to watch it, free or paid.

- **Catalogue:** more than 4,200 anime with official artwork, episode lists, trailers and links to streaming services.
- **Scores side by side:** what AniVerse members, Kitsu, Anime News Network, IMDb, Rotten Tomatoes and Metacritic think, where known, with critics' reviews.
- **Keeps itself up to date:** new anime, episodes, dates and scores arrive by themselves, and visitors never wait for it.
- **Lit by the artwork:** every page takes its light from the anime's own poster.
- **Release timeline:** every season, film and special in order, spaced by how long fans had to wait.
- **Community:** ratings out of ten, reviews, threaded discussion by episode with hidden spoilers, and a personal list.
- **Kept safe:** reporting, a moderators' page, password reset by mail, community rules and a privacy notice.
- **Free films:** ten openly licensed animations in our own player.

## Run it

Needs Node 22.15 or newer.

```
npm install
npm run dev
```

Nothing else is needed: without `DATABASE_URL` the app keeps its own PostgreSQL database in `.data/`.
`.env.example` lists every setting. Only one server at a time can use that database; a second one stops with a message.

Mail is saved in `.data/mail/` while developing, so a password reset can be tried without a mail server.

To open the moderators' page, sign up, put that email in `MODERATOR_EMAILS` in `.env.local` and restart. The link is under
Account on "My list".

A new database starts with the catalogue in `data/`. To bring it up to date, stop the server and run one of these:

| Command | What it updates | Takes about |
| --- | --- | --- |
| `npm run sync -- airing` | Shows on air: episodes, dates, scores | 1 minute |
| `npm run sync -- daily` | New anime, premieres, endings, every site's scores, and a seventh of the rest | 5 minutes |
| `npm run sync -- full` | Everything | 15 minutes |

`npm run db:snapshot` saves the result to `data/` for new checkouts, tests and builds.

## Put it online

1. On Vercel, import the project and connect a Neon database to it (Storage). That sets `DATABASE_URL`. Every release
   prepares the tables and fills an empty catalogue (`vercel.json`). Both run in Singapore, to be close to each other.
2. Set `BETTER_AUTH_SECRET` and `SYNC_SECRET`, and the optional settings in `.env.example`.
3. On GitHub, add the secrets `DATABASE_URL` and `SYNC_SECRET` and the variable `SITE_URL`. Updates then run every three hours
   and once a day (`.github/workflows/sync.yml`). GitHub pauses them after 60 days without activity in
   the project; one click on the Actions page starts them again.

Films play from Wikimedia Commons. To work without leaning on Commons, put copies in `public/video/` as
`<slug>-480.webm` and set `LOCAL_VIDEO=1` in `.env.development.local`.

## Check it

| Command | What it does |
| --- | --- |
| `npm run typecheck`, `npm run lint` | Types and lint |
| `npm test` | Unit and database tests, including checks on the data we ship |
| `npm run build` then `npm run test:e2e` | Browser tests on desktop and phone sizes, with accessibility checks |
| `npm run build` then `npx lhci autorun` | Speed budgets |

GitHub Actions runs all of these on every pull request.

## Where things are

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

## Licences

Film, data and font credits are on the site's credits page. The catalogue is adapted from
[anime-offline-database](https://github.com/manami-project/anime-offline-database) and shared under the
[Open Database Licence](https://opendatacommons.org/licenses/odbl/1-0/).
