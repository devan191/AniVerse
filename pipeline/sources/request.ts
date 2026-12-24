export const USER_AGENT = "aniverse-catalog-sync/0.1";

/** The service asked us to stop. Trying again straight away would be rude, and pointless. */
export class Refused extends Error {}

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Tries three times when a server is busy or the connection drops. */
export async function get(url: string, headers: Record<string, string> = {}, timeout = 55_000): Promise<Response> {
  const host = new URL(url).host;
  for (let attempt = 1; ; attempt++) {
    let problem: string;
    try {
      const response = await fetch(url, { headers: { "User-Agent": USER_AGENT, ...headers }, signal: AbortSignal.timeout(timeout) });
      if (response.ok) return response;
      if (response.status === 403 || response.status === 429) throw new Refused(`${host} refused a request (${response.status})`);
      problem = String(response.status);
      if (response.status < 500) attempt = 3;
    } catch (error) {
      if (error instanceof Refused) throw error;
      problem = (error as Error).message;
    }
    if (attempt >= 3) throw new Error(`${host}: ${problem}`);
    await wait(attempt * 2000);
  }
}

/** Runs the jobs a few at a time, in order. Stops at the first that fails. */
export async function inTurn<T, R>(jobs: T[], atOnce: number, run: (job: T) => Promise<R>, pause = 0): Promise<R[]> {
  const results: R[] = Array(jobs.length);
  let next = 0;
  let failed = false;
  await Promise.all(Array.from({ length: atOnce }, async () => {
    while (next < jobs.length && !failed) {
      const i = next++;
      try { results[i] = await run(jobs[i]!); } catch (error) { failed = true; throw error; }
      if (pause) await wait(pause);
    }
  }));
  return results;
}

export const batches = <T>(items: T[], size: number) => Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
