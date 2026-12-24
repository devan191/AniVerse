import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./test";

const pages = ["/", "/browse", "/browse?genre=Mecha", "/calendar", "/title/steins-gate", "/title/attack-on-titan/episodes", "/title/wing-it", "/sign-in", "/sign-up", "/title/the-pot", "/watch/wing-it", "/credits", "/rules", "/privacy", "/forgot-password", "/reset-password", "/nowhere"];

for (const path of pages) {
  test(`${path} is accessible, fits the screen and logs no errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => { if (message.type() === "error" && path !== "/nowhere") errors.push(message.text()); });
    await page.goto(path);
    await expect(page.locator("h1")).toHaveCount(1);
    await page.waitForLoadState("load");
    // Let the lights finish dimming before measuring contrast.
    if (path.startsWith("/watch")) await page.waitForTimeout(900);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  });
}

test("search works from the keyboard", async ({ page }) => {
  await page.goto("/");
  await expect(async () => {
    if (!(await page.getByRole("dialog").isVisible())) await page.keyboard.press("/");
    await expect(page.getByRole("dialog")).toBeVisible({ timeout: 1000 });
  }).toPass();
  await page.keyboard.type("spirited");
  await expect(page.getByRole("option", { name: /Spirited Away/ })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/title/spirited-away");
  await expect(page.getByRole("complementary", { name: "Where to watch" }).getByRole("link", { name: /Netflix/ })).toHaveAttribute("href", /netflix\.com/);
});

test("search explains when nothing matches", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("combobox").fill("zzzzqqq");
  await expect(page.getByRole("dialog").getByRole("status")).toContainText("Nothing called");
});

test("filters change the list and stay in the address", async ({ page }) => {
  await page.goto("/browse");
  await page.getByLabel("Genre").selectOption("Mecha");
  await expect(page).toHaveURL(/genre=Mecha/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mecha anime");
  await page.getByLabel("Decade").selectOption("1990");
  await expect(page).toHaveURL(/genre=Mecha.*decade=1990/);
  await page.reload();
  await expect(page.getByLabel("Decade")).toHaveValue("1990");
});

test("a poster opens its title without reloading, and still opens in a new tab", async ({ page, context }) => {
  await page.goto("/browse");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => { (window as Window & { kept?: boolean }).kept = true; });
  const poster = page.getByRole("link", { name: /^Death Note/ });
  const opened = context.waitForEvent("page");
  await poster.click({ modifiers: ["ControlOrMeta"] });
  await expect(await opened).toHaveURL("/title/death-note");
  await expect(page).toHaveURL("/browse");
  await poster.click();
  await expect(page).toHaveURL("/title/death-note");
  expect(await page.evaluate(() => (window as Window & { kept?: boolean }).kept)).toBe(true);
});

test("bad input is refused politely", async ({ request, page }) => {
  expect((await request.get("/api/search")).status()).toBe(400);
  expect((await request.get(`/api/search?q=${"a".repeat(200)}`)).status()).toBe(400);
  await page.goto("/browse?genre=%3Cscript%3E&page=-4&decade=abc");
  await expect(page.getByText("No titles match all of these.")).toBeVisible();
});

test("the opening carousel can be stepped through and stopped", async ({ page }) => {
  await page.goto("/");
  const carousel = page.getByRole("region", { name: "Featured anime" });
  // The titles change with what is popular.
  const third = carousel.getByRole("button", { name: /^Show / }).nth(2);
  const name = (await third.getAttribute("aria-label"))!.replace("Show ", "");
  await third.click();
  await expect(carousel.getByRole("heading", { name })).toBeVisible();
  await expect(carousel.getByRole("heading", { level: 1, includeHidden: true })).toBeHidden();
  await carousel.getByRole("button", { name: "Stop changing titles" }).click();
  await expect(carousel.getByRole("button", { name: "Start changing titles" })).toBeVisible();
});

test("the carousel moves on by itself, even with the pointer resting on it", async ({ page }) => {
  await page.goto("/");
  const first = page.getByRole("region", { name: "Featured anime" }).getByRole("heading", { level: 1, includeHidden: true });
  await expect(first).toBeVisible();
  await page.waitForLoadState("load");
  await page.mouse.move(200, 250);
  const started = Date.now();
  await expect(first).toBeHidden({ timeout: 9000 });
  expect(Date.now() - started).toBeLessThan(9000);
  await expect(page.getByRole("link", { name: "Explore" })).toBeVisible();
});

test("the calendar shows one day at a time", async ({ page }) => {
  await page.goto("/calendar");
  const days = page.getByRole("tab");
  await expect(days).toHaveCount(7);
  await expect(page.getByRole("tab", { selected: true })).toHaveAccessibleName(/today/);
  await page.getByRole("tab", { name: /^Sunday/ }).click();
  await expect(page.getByRole("tabpanel")).toHaveCount(1);
  await expect(page.getByRole("tabpanel", { name: /^Sunday/ }).getByRole("link").first()).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: /^Monday/ })).toBeFocused();
  await expect(page.getByRole("tabpanel", { name: /^Monday/ })).toBeVisible();
});

test("scores from other sites are shown with their source and age", async ({ page }) => {
  await page.goto("/title/spirited-away");
  const board = page.getByRole("list", { name: "Scores by site" });
  for (const site of ["Kitsu", "Anime News Network", "IMDb", "Rotten Tomatoes", "Metacritic"])
    await expect(board.getByRole("link", { name: site, exact: true })).toHaveAttribute("href", /^https:/);
  await expect(board.getByRole("listitem").filter({ hasText: "Rotten Tomatoes" })).toContainText(/\d+%/);
  await expect(board.getByRole("listitem").filter({ hasText: "IMDb" })).toContainText(/as of \w+ \d{4}/);
  await expect(page.getByRole("region", { name: /^Reviews/ }).getByRole("link", { name: "Anime News Network" })).toBeVisible();
});

test("the timeline marks the current title and leads to the others", async ({ page }) => {
  await page.goto("/title/attack-on-titan");
  const timeline = page.getByRole("region", { name: "Release timeline" });
  await expect(timeline.locator('[aria-current="true"]')).toContainText("Attack on Titan");
  await timeline.getByRole("link", { name: /Attack on Titan Season 2/ }).first().click();
  await expect(page).toHaveURL(/attack-on-titan-season-2/);
});

test("a trailer opens in place and closes with Escape", async ({ page }) => {
  await page.goto("/title/cowboy-bebop");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: /Trailer/ }).click();
  await expect(page.getByRole("dialog").locator("iframe")).toHaveAttribute("src", /youtube-nocookie\.com\/embed\//);
  await page.keyboard.press("Escape");
  await expect(page.locator("iframe")).toHaveCount(0);
});

test("a filter chosen before the page is ready still counts", async ({ page }) => {
  let release = () => {};
  const ready = new Promise<void>((resolve) => { release = resolve; });
  await page.route(/_next\/static\/.*\.js/, async (route) => { await ready; await route.continue(); });
  await page.goto("/browse", { waitUntil: "commit" });
  await page.getByLabel("Genre").selectOption("Mecha", { noWaitAfter: true });
  release();
  await expect(page).toHaveURL(/genre=Mecha/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mecha anime");
});

for (const path of ["/", "/title/steins-gate", "/title/monster", "/calendar"]) {
  test(`${path} stays still when the lettering arrives late`, async ({ page }) => {
    const waiting: (() => void)[] = [];
    let late = true;
    await page.route(/\.woff2/, async (route) => {
      if (late) await new Promise<void>((resolve) => waiting.push(resolve));
      await route.continue();
    });
    await page.addInitScript(() => {
      const seen = window as unknown as { moved: { by: number; what: string }[] };
      seen.moved = [];
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as (PerformanceEntry & { value: number; sources: { node: Node | null }[] })[])
          seen.moved.push({ by: entry.value, what: entry.sources.map(({ node }) => node?.textContent?.trim().slice(0, 40)).join(" / ") });
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await expect(page.locator("h1")).toBeVisible();
    await page.waitForTimeout(700);
    late = false;
    waiting.forEach((go) => go());
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);
    const moved = await page.evaluate(() => (window as unknown as { moved: { by: number; what: string }[] }).moved);
    expect(waiting.length).toBeGreaterThan(0);
    expect(moved.reduce((sum, { by }) => sum + by, 0), JSON.stringify(moved)).toBeLessThan(0.05);
  });
}

test("a click on a slow page is answered at once", async ({ page }) => {
  await page.goto("/calendar");
  await page.waitForLoadState("load");
  let answer = () => {};
  const held = new Promise<void>((resolve) => { answer = resolve; });
  await page.route(/\/browse\?.*_rsc=/, async (route) => { await held; await route.continue(); });
  await page.route(/\/browse$/, async (route) => { await held; await route.continue(); });
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Browse" }).click();
  await expect(page.locator(".going")).toBeVisible();
  answer();
  await expect(page).toHaveURL(/\/browse$/);
  await expect(page.locator(".going")).toHaveCount(0);
});

test("a picture that cannot be loaded leaves no broken sign", async ({ page }) => {
  await page.route("https://media.kitsu.app/**", (route) => route.fulfill({ status: 404, body: "" }));
  await page.goto("/title/steins-gate");
  await page.locator("#cast").scrollIntoViewIfNeeded();
  const broken = () => page.evaluate(async () => {
    const tried = [...document.images].filter((picture) => picture.currentSrc && picture.complete);
    return (await Promise.all(tried.map((picture) => picture.decode().then(() => 0, () => 1)))).filter(Boolean).length;
  });
  await expect.poll(broken).toBe(0);
  await expect(page.locator("#cast img").first()).toHaveAttribute("src", /^data:/);
});
