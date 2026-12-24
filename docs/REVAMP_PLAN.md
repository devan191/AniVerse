# AniVerse plan

Updated 24 December 2026. How the system works is in [ARCHITECTURE.md](ARCHITECTURE.md).

## The idea

Everything there is to know about an anime on one page: scores, reviews, discussion, trailers, episodes, cast,
the order things came out in, and where to watch it, free or paid. Films we may legally show play on the site.

Fixed rules: everything runs on free plans with no card, and pirate sites are never linked.

## Design

**The page is lit by the artwork.** The stage is always black. The only strong colour is the anime's own, sampled from
its poster: it glows behind the cards, tints the genres and draws the vote chart. Gold is kept for ratings.

| Part | Choice |
| --- | --- |
| Lettering | Dela Gothic One for titles, a heavy Japanese poster face. Zen Kaku Gothic New for the rest |
| Cards | Official key art that tilts towards the pointer, catches the light and shows more |
| Signature | The release timeline: the line between two parts is as long as fans had to wait |
| From Apple's TV app | True black, big artwork, white pill buttons, few controls |

## Progress

| Step | State |
| --- | --- |
| Catalogue, artwork, home, browse, search, calendar, anime pages | Built |
| Accounts, ratings, reviews, discussion, personal list | Built, running on a local database |
| Player with ten free films | Built, to be extended later |
| Catalogue in PostgreSQL, updated automatically | Built and tested locally with the live sources. The schedule starts once the project is on GitHub with an online database |
| Put online: GitHub, Neon database, Vercel | Next |
| Scores and critics' reviews from other sites | Built. IMDb, Rotten Tomatoes and Metacritic only where Wikidata has them |
| Reporting, moderation, password reset, rules, privacy notice | Built. Needs a mail server, moderator emails and a contact address once online |
| AI: search by description, "why you may like this" | Planned, on Cloudflare Workers AI's free allowance |
| Error monitoring with Sentry | Planned |

## Free plans and their limits

| Service | Free allowance | How we stay inside it |
| --- | --- | --- |
| Vercel Hobby | 100 GB transfer a month, non-commercial only | Pages are cached. Artwork and video never pass through Vercel |
| Neon | 1 GB storage, 5 GB transfer | The whole catalogue takes 56 MB. Pages are cached, and an update writes only what changed |
| Cloudflare Workers AI | 10,000 units a day | Rate limits and cached answers |
| GitHub Actions | Free for public repositories | Checks and catalogue refresh |

With no card attached, a traffic spike can pause the site but cannot create a bill.

## Open questions

- **Kitsu.** Details and artwork come from Kitsu's public API. Its documentation states no usage limits, and its terms page
  could not be opened by our tools, so read it before going public. Artwork belongs to the studios. Links to it live in one
  file, `src/lib/media.ts`, so the source can be changed.
- **IMDb.** Its free files may not be republished in an online database, so most titles only link to IMDb. Showing its score for
  every title needs a paid licence.
- **TMDB** would add where-to-watch by country. Its API could not be reached from the development network.
