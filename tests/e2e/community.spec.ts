import { readdirSync, readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./test";

/** Creates an account and comes back to the given page. The password is random and never leaves this test. */
async function join(page: Page, name: string, next: string, email = `${crypto.randomUUID()}@example.test`) {
  const account = { email, password: crypto.randomUUID() };
  await page.goto(`/sign-up?next=${next}`);
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(next);
  return account;
}

test("a visitor is sent to sign in, then back", async ({ page }) => {
  await page.goto("/title/monster");
  await page.getByRole("button", { name: "Write a review" }).click();
  await expect(page).toHaveURL("/sign-in?next=%2Ftitle%2Fmonster");
  await page.goto("/library");
  await expect(page).toHaveURL("/sign-in?next=/library");
});

test("a wrong password is explained, and links cannot send people elsewhere", async ({ page }) => {
  const { email, password } = await join(page, "Mika", "/browse");
  await page.context().clearCookies();
  await page.goto("/sign-in?next=//example.com");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("not the password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("do not match an account")).toBeVisible();
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/library");
});

test("two people rate, review and discuss one anime", async ({ page, browser }, info) => {
  // Each screen size gets an anime of its own, because both use one database.
  const path = info.project.name === "phone" ? "/title/akira" : "/title/cowboy-bebop";
  const asha = await join(page, "Asha", path);
  await page.getByText("9, Great").or(page.getByRole("radio", { name: "9, Great" })).first().check({ force: true });
  await expect(page.getByRole("list", { name: "Scores by site" }).getByRole("listitem").first()).toContainText(/AniVerse1 member.*9\.0/);
  await page.getByRole("combobox", { name: "My list" }).selectOption("watched");

  await page.getByRole("button", { name: "Write a review" }).click();
  await page.getByLabel("Title").fill("Jazz, debt and an empty fridge");
  await page.getByRole("textbox", { name: "Review" }).fill("Too short");
  await page.getByRole("button", { name: "Publish review" }).click();
  await expect(page.getByRole("button", { name: "Publish review" })).toBeVisible();
  await page.getByRole("textbox", { name: "Review" }).fill("Every part is its own small film, and the ending still leaves a mark years later.");
  await page.getByRole("button", { name: "Publish review" }).click();
  await expect(page.getByRole("heading", { name: "Jazz, debt and an empty fridge" })).toBeVisible();

  const spoiler = "The last fight decides everything.";
  await page.getByRole("textbox", { name: /^Say something/ }).fill(spoiler);
  await page.getByLabel("Contains spoilers").check();
  await page.getByRole("button", { name: "Post comment" }).click();
  await expect(page.getByText(spoiler)).toBeVisible();

  const other = await browser.newPage();
  await join(other, "Ren", path);
  await expect(other.getByText("Contains spoilers. Show it")).toBeVisible();
  await expect(other.getByText(spoiler)).toHaveCount(0);
  await other.getByRole("button", { name: "Contains spoilers. Show it" }).click();
  await expect(other.getByText(spoiler)).toBeVisible();
  await other.getByRole("button", { name: /^Helpful/ }).click();
  await expect(other.getByRole("button", { name: /^Helpful/ })).toHaveAttribute("aria-pressed", "true");
  await other.getByRole("button", { name: "Reply", exact: true }).click();
  await other.getByRole("textbox", { name: "Reply to Asha" }).fill("And the music under it.");
  await other.getByRole("button", { name: "Post reply" }).click();
  await expect(other.getByText("And the music under it.")).toBeVisible();
  await expect(other.getByRole("button", { name: "Delete", exact: true })).toHaveCount(1);
  await other.close();

  await page.goto("/library");
  await expect(page.getByRole("region", { name: "Watched" }).getByText("You gave it 9")).toBeVisible();
  // Deleting the account takes the review and the whole thread with it.
  await page.getByRole("button", { name: "Delete account" }).click();
  await page.getByLabel(/^Password, to delete/).fill(asha.password);
  await page.getByRole("button", { name: "Delete for good" }).click();
  await expect(page).toHaveURL("/");
  await page.goto(path);
  await expect(page.getByText(/^Nobody has reviewed/)).toBeVisible();
});

test("a password cannot end up in the address when the page is slow", async ({ page }) => {
  await page.route(/_next\/static\/.*\.js/, (route) => route.abort());
  for (const [path, button] of [["/sign-in", "Sign in"], ["/sign-up", "Create account"], ["/reset-password?token=x", "Save new password"]] as const) {
    await page.goto(path);
    await expect(page.getByRole("button", { name: button, exact: true })).toBeDisabled();
    await expect(page.locator("form[method=post]")).toBeVisible();
  }
});

test("changes from another website are refused", async ({ request }) => {
  const reply = await request.post("/api/auth/sign-up/email", {
    headers: { Origin: "https://example.com", Cookie: "better-auth.session_token=x" },
    data: { name: "Eve", email: `${crypto.randomUUID()}@example.test`, password: crypto.randomUUID() },
  });
  expect(reply.status()).toBe(403);
});

test("a forgotten password can be replaced once, by mail", async ({ page, browser }) => {
  const { email, password } = await join(page, "Noor", "/browse");
  const visitor = await browser.newPage();
  await visitor.goto("/sign-in");
  await visitor.getByRole("link", { name: "Forgotten your password?" }).click();
  await visitor.waitForURL("/forgot-password");
  await visitor.getByLabel("Email").fill(email);
  await visitor.getByRole("button", { name: "Send the link" }).click();
  await expect(visitor.getByRole("status")).toContainText("a link is on its way");

  const folder = "test-results-mail";
  const mail = () => readdirSync(folder).filter((file) => file.includes(email)).map((file) => readFileSync(`${folder}/${file}`, "utf8"));
  await expect.poll(() => mail().length).toBe(1);
  const link = /http\S+token=\S+/.exec(mail()[0]!)![0];
  const next = crypto.randomUUID();
  await visitor.goto(link);
  await visitor.getByLabel("New password").fill(next);
  await visitor.getByRole("button", { name: "Save new password" }).click();
  await expect(visitor.getByRole("status")).toContainText("Your new password is set");
  // Whoever was signed in with the old password no longer is.
  await page.goto("/library");
  await expect(page).toHaveURL("/sign-in?next=/library");

  await visitor.goto(link);
  await visitor.getByLabel("New password").fill(crypto.randomUUID());
  await visitor.getByRole("button", { name: "Save new password" }).click();
  await expect(visitor.getByText("expired or was already used")).toBeVisible();

  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("do not match an account")).toBeVisible();
  await page.getByLabel("Password").fill(next);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/library");
  await visitor.close();
});

test("asking for a link does not reveal whether an account exists", async ({ page }) => {
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(`${crypto.randomUUID()}@example.test`);
  await page.getByRole("button", { name: "Send the link" }).click();
  await expect(page.getByRole("status")).toContainText("a link is on its way");
});

test("a reported comment is hidden by a moderator, who can also block its writer", async ({ page, browser }, info) => {
  const path = info.project.name === "phone" ? "/title/paprika" : "/title/perfect-blue";
  const advert = `Buy cheap watches, ${crypto.randomUUID()}`;
  const writer = `Seller ${info.project.name}`;
  await join(page, writer, path);
  await page.getByRole("textbox", { name: /^Say something/ }).fill(advert);
  await page.getByRole("button", { name: "Post comment" }).click();
  await expect(page.getByText(advert)).toBeVisible();
  await expect(page.getByRole("button", { name: "Report", exact: true })).toHaveCount(0);
  // Nobody else can open the moderators' page.
  expect((await page.goto("/moderation"))?.status()).toBe(404);

  const context = await browser.newContext();
  const moderator = await context.newPage();
  await join(moderator, "Mod", path, `moderator-${info.project.name}@example.test`);
  await moderator.getByRole("button", { name: "Report", exact: true }).click();
  await moderator.getByRole("radio", { name: "Spam or advertising" }).check();
  await moderator.getByRole("button", { name: "Send report" }).click();
  await expect(moderator.getByText("A moderator will look at it.")).toBeVisible();

  await moderator.goto("/library");
  await moderator.getByRole("link", { name: /^Moderation, \d+ report/ }).click();
  moderator.on("dialog", (dialog) => void dialog.accept());
  const waiting = moderator.getByRole("region", { name: "Waiting for you" }).getByRole("listitem").filter({ hasText: advert });
  await expect(waiting).toContainText("1 for spam");
  const { violations } = await new AxeBuilder({ page: moderator }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes[0]!.html}`)).toEqual([]);
  expect(await moderator.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await moderator.screenshot({ path: info.outputPath("moderation.png") });
  await waiting.getByRole("button", { name: `Hide it and block ${writer}` }).click();
  await expect(moderator.getByRole("region", { name: "Hidden" }).getByText(advert)).toBeVisible();

  // Its writer still sees it, marked as hidden, and cannot post again.
  await page.goto(path);
  await expect(page.getByText("Hidden from everyone else after a report.")).toBeVisible();
  await page.getByRole("textbox", { name: /^Say something/ }).fill("Again");
  await page.getByRole("button", { name: "Post comment" }).click();
  await expect(page.getByText("A moderator has stopped this account from posting.")).toBeVisible();
  await moderator.goto(path);
  await expect(moderator.getByRole("button", { name: "Post comment" })).toBeVisible();
  await expect(moderator.getByText(advert)).toHaveCount(0);

  await moderator.goto("/moderation");
  await moderator.getByRole("region", { name: "Hidden" }).getByRole("listitem").filter({ hasText: advert }).getByRole("button", { name: "Show again" }).click();
  await expect(moderator.getByText(advert)).toHaveCount(0);
  await moderator.goto(path);
  await expect(moderator.getByText(advert)).toBeVisible();
  await context.close();
});
