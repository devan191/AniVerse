import { readFileSync } from "node:fs";
import { zstdDecompressSync } from "node:zlib";
import sharp from "sharp";
import { afterEach, expect, it, vi } from "vitest";
import { GET } from "@/app/art/[...path]/route";
import { isPicture } from "@/lib/media";

const ask = (path: string, query = "") => GET(new Request(`https://site.test/art${query}`, { headers: { cookie: "session=secret" } }), { params: Promise.resolve({ path: path.split("/") }) });
const kitsu = (answer: Response | Error) => vi.spyOn(globalThis, "fetch").mockImplementation(async () => { if (answer instanceof Error) throw answer; return answer; });
afterEach(() => vi.restoreAllMocks());

it("passes on a picture, keeps it for a year and tells Kitsu nothing about the visitor", async () => {
  const fetched = kitsu(new Response("picture", { headers: { "content-type": "image/jpeg", "set-cookie": "a=b" } }));
  const answer = await ask("anime/poster_images/10/small.jpg");
  expect(await answer.text()).toBe("picture");
  expect(answer.headers.get("cache-control")).toContain("max-age=31536000");
  expect(answer.headers.get("set-cookie")).toBeNull();
  const [url, options] = fetched.mock.calls[0]!;
  expect(url).toBe("https://media.kitsu.app/anime/poster_images/10/small.jpg");
  expect(options?.headers).toBeUndefined();
});

it.each(["users/avatars/1/small.jpg", "anime/../users/1.jpg", "anime/1/page.html", "anime/1/drawing.svg", "anime/x@evil.test/a.jpg"])("refuses %s without asking Kitsu", async (path) => {
  const fetched = kitsu(new Response("no"));
  expect((await ask(path)).status).toBe(404);
  expect(fetched).not.toHaveBeenCalled();
});

it("never keeps a failure, or anything that is not a picture", async () => {
  for (const answer of [new Error("offline"), new Response("busy", { status: 503 }), new Response("<script>", { headers: { "content-type": "text/html" } })]) {
    kitsu(answer);
    const { status, headers } = await ask("anime/1/small.jpg");
    expect([status, headers.get("cache-control")]).toEqual([502, "no-store"]);
    vi.restoreAllMocks();
  }
});

it("makes the small size for lists, and no other", async () => {
  const poster = await sharp({ create: { width: 284, height: 402, channels: 3, background: "#884422" } }).jpeg().toBuffer();
  const fetched = kitsu(new Response(new Uint8Array(poster), { headers: { "content-type": "image/jpeg" } }));
  const answer = await ask("anime/1/small.jpg", "?w=160");
  const { width, format } = await sharp(await answer.arrayBuffer()).metadata();
  expect([width, format, answer.headers.get("content-type")]).toEqual([160, "webp", "image/webp"]);
  fetched.mockClear();
  expect((await ask("anime/1/small.jpg", "?w=5000")).status).toBe(404);
  expect(fetched).not.toHaveBeenCalled();
});

it("accepts every picture in the catalogue", () => {
  const found: string[] = [];
  const walk = (value: unknown) => {
    if (typeof value === "string") { if (/^\w+\/\S+\.\w{3,4}$/.test(value)) found.push(value); }
    else if (value && typeof value === "object") Object.values(value).forEach(walk);
  };
  walk(JSON.parse(zstdDecompressSync(readFileSync("data/catalogue.json.zst")).toString()));
  expect(found.length).toBeGreaterThan(40_000);
  expect(found.filter((path) => !isPicture(path)).slice(0, 10)).toEqual([]);
});
