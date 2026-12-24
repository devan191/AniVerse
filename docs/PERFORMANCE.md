# Performance

Measured with Lighthouse on 24 December 2026 against the production build on a laptop, as a mid-range phone
on slow 4G. The network and processor were really slowed down (`throttlingMethod: devtools`), not estimated.
Artwork came from Kitsu's servers over the real internet. Each figure is the middle of three runs.

| Page | Score | First paint | Largest paint | Blocking | Layout shift | JavaScript | Pictures | Total |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Home | 84 | 1.6 s | 2.0 s | 585 ms | 0 | 151 KB | 373 KB | 708 KB |
| Anime page | 97 | 1.2 s | 1.8 s | 165 ms | 0 | 161 KB | 41 KB | 382 KB |
| Browse | 90 | 1.1 s | 3.1 s | 140 ms | 0 | 153 KB | 326 KB | 626 KB |
| Film page | 95 | 1.3 s | 1.9 s | 237 ms | 0 | 161 KB | 86 KB | 379 KB |

Accessibility, best practices and SEO were 100 on all four.

**Blocking time depends on what else the laptop is doing.** Home was measured after its last change, when the laptop was
busier: the other three pages, unchanged, also showed 390 to 440 ms then, and scored 80 to 99. In the run above Home had 215 ms.
Loading the page with and without that change, in turns, showed no added blocking. Blocking time only warns in CI for this reason.

**Weak spot:** Browse's main picture (1.9 to 4.0 s) often misses Google's 2.5 s mark for "good" on a slow phone.

**The first visit after starting with the built-in database is slow**, about 15 seconds, while it unpacks the catalogue. With a
PostgreSQL server, as online, the first visit took 1.3 seconds and later ones about 0.03.

## Updates

After an update the next visitor gets the old page in 16 to 19 ms while the new one is built, and the one after that gets the
new page. Measured against a real PostgreSQL 17 server, and checked by `tests/e2e/updates.spec.ts`.

## Before and after

The artwork-led design started out far too heavy for a phone. "Before" is one run, "after" the middle of three.

| Page | | Score | Largest paint | Pictures |
| --- | --- | --- | --- | --- |
| Home | Before | 66 | 28.6 s | 3,077 KB |
| | After | 84 | 2.0 s | 373 KB |
| Anime page | Before | 86 | 3.9 s | 284 KB |
| | After | 97 | 1.8 s | 41 KB |
| Browse | Before | 75 | 6.6 s | 892 KB |
| | After | 90 | 3.1 s | 326 KB |

What was done:

- **Cards draw and download only when close to the screen** (`content-visibility`). Lazy loading alone fetched posters
  thousands of pixels away.
- **The first row of posters waits for the main picture**, three seconds at most. They shared one slow connection, and the
  picture came last, at 4.4 s.
- **Phones get portrait key art, not the wide banner.** They were downloading a 3,360 pixel picture to show a sliver.
- **The blurred backdrop on phones reuses the poster file** that is on the page anyway.
- **Carousel links preload on intent.** Before, eight anime pages and their pictures were fetched in advance.
- **The first slide is the only one counted as the main picture.** Browsers count an enlarged picture as bigger, so the
  slow zoom made a later slide replace the first at about 14 s. The first slide now starts enlarged and later ones do not.
  Much of the 28.6 s was this effect, so not all of that gain is loading speed.
- **The connection to the artwork server opens early** (`preconnect`).

## How pages stay light

- **Pages are static** where possible. Reviews and comments load after the page has been drawn.
- **Japanese lettering** loads after first paint, and only the slices a page needs.
- **Trailers** load YouTube's player only when someone presses Trailer.
- **Files with a hash in their name** are cached for a year.

## Budgets

`lighthouserc.json` fails a pull request on slow paints, layout shift, accessibility below 100, too much JavaScript or
heavy pictures.
