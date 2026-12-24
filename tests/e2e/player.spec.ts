import { expect, test } from "./test";

const now = (page: import("@playwright/test").Page) => page.locator("video").evaluate((v: HTMLVideoElement) => v.currentTime);

test("the site is always dark, and play leads to the player and back", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/title/wing-it");
  const colour = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  expect(await colour()).toBe("rgb(0, 0, 0)");
  await page.getByRole("link", { name: /^Play/ }).click();
  await expect(page).toHaveURL("/watch/wing-it");
  expect(await colour()).toBe("rgb(0, 0, 0)");
  await expect.poll(() => now(page)).toBeGreaterThan(0.3);
  await page.mouse.move(200, 200);
  await page.getByRole("link", { name: "Wing It!" }).click();
  await expect(page).toHaveURL("/title/wing-it");
});

test("the keyboard controls playback", async ({ page }) => {
  await page.goto("/watch/wing-it");
  const video = page.locator("video");
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThan(2);
  await video.evaluate((v: HTMLVideoElement) => { v.muted = true; return v.play(); });
  await page.keyboard.press("k");
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
  const before = await now(page);
  await page.keyboard.press("l");
  await expect.poll(() => now(page)).toBeCloseTo(before + 10, 0);
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => now(page)).toBeCloseTo(before + 5, 0);
  await page.keyboard.press("m");
  await expect(page.getByRole("button", { name: "Mute", exact: true })).toBeVisible();
  await page.keyboard.press("i");
  await expect(page.getByRole("region", { name: "Playback details" })).toContainText("Time to start");
});

test("changing quality keeps your place", async ({ page }) => {
  await page.goto("/watch/wing-it?t=20");
  await expect.poll(() => now(page)).toBeGreaterThanOrEqual(20);
  await page.locator("video").evaluate((v: HTMLVideoElement) => v.pause());
  await page.locator("[aria-controls=player-settings]").click();
  await page.getByText("240p", { exact: true }).click();
  await expect.poll(() => page.locator("video").evaluate((v: HTMLVideoElement) => v.currentSrc)).toContain("240p");
  await expect.poll(() => now(page)).toBeGreaterThanOrEqual(19);
});

test("a film resumes where you stopped", async ({ page }) => {
  await page.goto("/watch/wing-it?t=25");
  await expect.poll(() => now(page)).toBeGreaterThanOrEqual(25);
  await page.locator("video").evaluate((v: HTMLVideoElement) => v.pause());
  await page.goto("/title/wing-it");
  await expect(page.getByRole("link", { name: /Resume from 0:2\d/ })).toBeVisible();
  await page.goto("/watch/wing-it");
  await expect.poll(() => now(page)).toBeGreaterThanOrEqual(24);
});

test("a video that cannot load says so and offers another quality", async ({ page }) => {
  await page.route("https://upload.wikimedia.org/**", (route) => route.abort());
  await page.goto("/watch/wing-it");
  await expect(page.getByRole("alert").filter({ hasText: "This video did not load" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Play in 480p" })).toBeVisible();
});
