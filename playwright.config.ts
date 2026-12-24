import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

const channel = process.env.BROWSER_CHANNEL;
// Another port lets two halves of the suite run side by side.
const port = process.env.TEST_PORT ?? "3100";
// Mail the site would send is saved here instead.
const mail = "test-results-mail";
// Shared with tests/e2e/updates.spec.ts. Tests run in processes of their own that inherit it.
const secret = (process.env.TEST_SYNC_SECRET ??= randomBytes(16).toString("hex"));
mkdirSync(mail, { recursive: true });
const site = `http://localhost:${port}`;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  timeout: 60_000,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 2,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  // Moving on after sign-up includes hashing a password, which is slow on a busy machine.
  expect: { timeout: 10_000 },
  // Recording every test needs more memory than a laptop with other programs open has to spare.
  use: { baseURL: site, trace: process.env.CI ? "retain-on-failure" : "off" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel } },
    { name: "phone", use: { ...devices["Pixel 7"], channel } },
  ],
  // Tests run against the real production build.
  webServer: {
    command: `npm start -- --port ${port}`,
    url: site,
    reuseExistingServer: false,
    // A database that disappears when the tests end, or a new one on a real server, prepared with "npm run db:setup".
    env: { LOCAL_DB: "memory", DATABASE_URL: process.env.TEST_DATABASE_URL ?? "", SYNC_SECRET: secret, BETTER_AUTH_URL: site, BETTER_AUTH_SECRET: randomBytes(32).toString("hex"), SMTP_URL: "", MAIL_DIR: mail, MODERATOR_EMAILS: "moderator-desktop@example.test,moderator-phone@example.test" },
  },
});
