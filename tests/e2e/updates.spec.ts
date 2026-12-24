import postgres from "postgres";
import { expect, test } from "./test";

test("only the update script can refresh pages", async ({ request }) => {
  expect((await request.post("/api/revalidate", { data: { anime: ["monster"] } })).status()).toBe(401);
  expect((await request.post("/api/revalidate", { headers: { authorization: "Bearer guess" }, data: { anime: ["monster"] } })).status()).toBe(401);
  const headers = { authorization: `Bearer ${process.env.TEST_SYNC_SECRET}` };
  expect((await request.post("/api/revalidate", { headers, data: { anime: "monster" } })).status()).toBe(400);
  expect((await request.post("/api/revalidate", { headers, data: { anime: [] } })).status()).toBe(200);
});

test("an update shows without anyone waiting for it", async ({ request }, { project }) => {
  test.skip(!process.env.TEST_DATABASE_URL, "Needs a database that a second program can change");
  // One each, because both sizes may run at once.
  const slug = project.name === "phone" ? "mononoke" : "planetes";
  const visit = async () => {
    const page = await request.get(`/title/${slug}`);
    return { cache: page.headers()["x-nextjs-cache"], score: /Rated <\/span><span[^>]*>([\d.]+)</.exec(await page.text())?.[1] };
  };
  const db = postgres(process.env.TEST_DATABASE_URL!, { max: 1 });
  try {
    await visit();
    const before = await visit();
    expect(before.cache).toBe("HIT");
    const score = before.score === "9.7" ? 9.6 : 9.7;
    await db`update anime set score = ${score} where slug = ${slug}`;
    await request.post("/api/revalidate", { headers: { authorization: `Bearer ${process.env.TEST_SYNC_SECRET}` }, data: { anime: [slug] } });
    // The next visitor gets the page there is, at once. It is replaced behind their back.
    expect(await visit()).toEqual({ cache: "STALE", score: before.score });
    await expect.poll(async () => (await visit()).score).toBe(String(score));
  } finally {
    await db.end();
  }
});
