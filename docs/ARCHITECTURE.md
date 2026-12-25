# Architecture

```mermaid
flowchart LR
  subgraph Every three hours and every day
    K[Kitsu API] --> S[pipeline/sync.ts]
    O[anime-offline-database] --> S
    W[Wikidata] --> S
    A[Anime News Network] --> S
  end
  S -->|what changed| D[(PostgreSQL)]
  S -->|which pages| N[Next.js]
  V[Visitor] -->|pages| C[CDN cache] --> N
  V -->|artwork| C
  N -->|artwork not kept yet| M[Kitsu media host]
  V -->|trailers| Y[YouTube player]
  V -->|ratings, reviews, comments| N
  N --> D
```

## Two kinds of data

**The catalogue** is the same for everyone. Only `pipeline/sync.ts` writes it. Its pages are kept ready on the CDN, so most
visits never reach the database.

**What people do** (accounts, ratings, reviews, comments, lists) changes all the time. Anime pages fetch it after they have
been drawn, so they stay cacheable.

`src/lib/catalog.ts` is the only code that reads the catalogue, and `src/lib/community.ts` the only code that reads what
people wrote. Everything people change goes through `src/app/actions.ts`. The ten free films are the exception: they were
prepared by hand and stay in `data/films.json`.

## An update, step by step

1. GitHub Actions starts `sync.ts`: every three hours for shows on air, once a day for everything else.
2. It asks Kitsu, then the other sources. Kitsu must answer. If another one is down, what it said last time is kept, and the
   run notes it in `sync_run`.
3. It checks that the answers make sense. If many anime are suddenly missing or have lost most of their votes, it stops
   and changes nothing.
4. It compares a fingerprint of each part of each anime (details, episodes, cast, scores and so on) with the stored one,
   and writes only the parts that differ, all in one transaction.
5. It sends the addresses of the changed anime to `/api/revalidate`, which marks their pages as old.
6. The next visitor gets the old page at once, and the server builds the new one behind it. Nobody waits.

New anime come in only with the daily update, because it sees every source and so knows what to leave out. An anime keeps
its address for good, even if its title changes. One that Kitsu removes is hidden, not deleted, because people may have
written about it. Two updates never run at once.

The opening carousel is chosen the same way, from data: recent hits and shows on air, well rated, with a trailer and wide art
that is sharp enough, plus two classics that change every week.

## Database

The catalogue:

```mermaid
erDiagram
  anime ||--o{ episode : has
  anime ||--o{ anime_character : features
  character ||--o{ anime_character : "appears in"
  person ||--o{ anime_character : voices
  anime ||--o{ anime_genre : "belongs to"
  genre ||--o{ anime_genre : groups
  anime ||--o{ anime_studio : "made by"
  studio ||--o{ anime_studio : makes
  anime ||--o{ watch_link : "is shown on"
  service ||--o{ watch_link : shows
  anime ||--o{ relation : "is connected by"
  anime ||--o{ outside_score : "is rated by other sites"
  anime ||--o{ outside_link : "has pages on other sites"
  anime ||--o{ critic : "is reviewed by"
  anime ||--o{ source_fact : "is described by"
```

- `anime_card` is a view with what a card shows. Every list on the site reads it.
- `source_fact` keeps the last answer of each source, so one that is down does not empty the page.
- `relation` may point at anime we do not list, so it stores their title and date too.

What people do:

```mermaid
erDiagram
  user ||--o{ session : has
  user ||--o{ account : "signs in with"
  user ||--o{ rating : gives
  anime ||--o{ rating : gets
  anime ||--o{ comment : "is discussed in"
  anime ||--o{ list_entry : "is kept in"
  rating ||--o| review : "is explained by"
  review ||--o{ review_vote : "found helpful"
  user ||--o{ comment : writes
  comment ||--o{ comment : "replied to by"
  comment ||--o{ comment_like : gets
  user ||--o{ list_entry : keeps
  user ||--o{ report : sends
  review ||--o{ report : "is subject of"
  comment ||--o{ report : "is subject of"
```

- A person rates an anime once and reviews it once. The keys guarantee it, not the code.
- A review points at its rating, so a score is stored in one place.
- Deleting an account removes everything that person wrote.
- Scores outside 1 to 10 are refused by the database itself.
- A report is about one review or one comment, never both, and a person can report the same thing once.

The tables are in `src/db/schema.ts` and `src/db/catalogue.ts`, and the migrations in `drizzle/`. Without `DATABASE_URL` the app runs PostgreSQL inside
its own process (PGlite), so a new developer needs no setup, and tests use the real database engine. Two processes writing to
its folder would damage it, so a server leaves its process number in `.data/server.pid` and a second one refuses to start.

## A rating, step by step

1. The star fills at once. The browser calls a server action.
2. The action reads the session from its cookie and checks the input with Zod.
3. It writes one row, replacing an earlier rating.
4. The page fetches the anime's community data again, this time with the reader's own votes.

Visitors who are not signed in share one cached copy for 20 seconds, so a popular page costs very few queries.

## A report, step by step

1. Someone signed in reports a review or comment and picks a reason. The writer is not told who did.
2. Three open reports hide it at once. Its writer still sees it, marked as hidden.
3. A moderator hides it, leaves it up, or also stops the writer from posting. All of it can be undone.

Moderators are named by email in `MODERATOR_EMAILS`, so no bug in the site can promote anyone. For everybody else their page
does not exist.

## Security

- Passwords are stored as salted scrypt hashes by Better Auth. Session cookies cannot be read by scripts.
- Every change needs a session and may only touch that person's own rows. Sign-in is rate limited.
- A password reset link works once, for an hour, and signs out every device. The answer is the same whether or not the
  account exists, and mail goes out after the reply, so timing gives nothing away either.
- Forms that ask for a password stay switched off until the page's code runs, so the browser never puts one in the address.
- Old sign-ins, used links and counts of tries are deleted whenever someone signs in.
- Changes sent from another website are refused.
- After signing in, people are only ever sent to pages on this site.
- Streaming links are written by volunteers, so the pipeline keeps one only if its address belongs to the service it names.

## Decisions

| Decision | Why | Cost |
| --- | --- | --- |
| Pages kept ready, rebuilt only when their anime changes | Quick for visitors, and a free database that sleeps is rarely woken | The first visitor after an update still sees the old page |
| Updates run on GitHub Actions, not on the site | They take minutes, and free hosting stops long jobs | Times are approximate |
| A copy of the catalogue ships with the code | A new checkout, tests and builds work without a server or the internet | 6 MB in the repository, renewed by hand |
| Artwork loaded from Kitsu through Vercel's network (`/art`), with no copies of our own | We hold no rights to it, and image processing has tight free limits. Straight from Kitsu, pictures took up to 22 s in India, because they came from Frankfurt | We depend on their server, and pictures count towards Vercel's free 100 GB a month |
| Every site's score shown apart, on its own scale | Mixing them would hide who voted and how many | More numbers to read |
| Anime that the open dataset lists twice, or bundles together, are matched by name, year and length in every update (`pipeline/sources/same.ts`) | Timelines showed blank cards for anime that have a page | An unusual name can still go unmatched, and then shows as "Not in our catalogue" |
| IMDb, Rotten Tomatoes and Metacritic scores only as recorded in Wikidata | IMDb forbids republishing its files in an online database. Wikidata is public domain | Few titles have one, and some are years old, so each shows its date |
| AniList and MyAnimeList linked, not copied | AniList bars sites where people keep anime lists. MyAnimeList needs a key and an agreement | One click to see those scores |
| Accounts in our own database | No second service, no limits on users | Password resets need a mail server once deployed |

## Checks on every pull request

Lint, types, unit tests, database tests, updates with every kind of failure played out, a browser run on desktop and phone
sizes against a real PostgreSQL server with accessibility checks, and speed budgets. See `.github/workflows/`.
