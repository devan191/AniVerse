import { readFileSync } from "node:fs";
import { test as base } from "@playwright/test";

const clip = readFileSync("tests/fixtures/clip.webm");

const picture = '<svg xmlns="http://www.w3.org/2000/svg" width="550" height="780"><rect width="100%" height="100%" fill="#456"/></svg>';

/** Tests play our own clip and use a plain picture. Nothing is requested from Wikimedia, Kitsu or YouTube. */
export const test = base.extend<{ testClip: void }>({
  testClip: [
    async ({ page }, use) => {
      await page.route("https://upload.wikimedia.org/**", (route) => {
        const [, from = "0", to] = /bytes=(\d+)-(\d*)/.exec(route.request().headers()["range"] ?? "") ?? [];
        const start = Number(from);
        const end = to ? Number(to) : clip.length - 1;
        return route.fulfill({
          status: 206,
          contentType: "video/webm",
          headers: { "Accept-Ranges": "bytes", "Content-Range": `bytes ${start}-${end}/${clip.length}` },
          body: clip.subarray(start, end + 1),
        });
      });
      await page.route("https://media.kitsu.app/**", (route) => route.fulfill({ contentType: "image/svg+xml", body: picture }));
      await page.route(/youtube(-nocookie)?\.com|ytimg\.com/, (route) => route.fulfill({ contentType: "text/html", body: "<title>Trailer</title>" }));
      await use();
    },
    { auto: true },
  ],
});
export { expect } from "@playwright/test";
