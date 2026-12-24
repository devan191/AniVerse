/** npm run sync -- airing | daily | full */
import { getDb } from "../src/db/open.ts";
import { notify } from "./notify.ts";
import { JOBS, sync, type Job } from "./sync.ts";

const job = process.argv[2] as Job;
if (!JOBS.includes(job)) {
  console.error(`Say which update to run: npm run sync -- ${JOBS.join(" | ")}`);
  process.exit(2);
}
try {
  const started = Date.now();
  const report = await sync(await getDb(), job);
  console.log(`${job}: checked ${report.checked}, added ${report.added.length}, changed ${report.changed.length}, removed ${report.removed.length} in ${Math.round((Date.now() - started) / 1000)} s`);
  if (report.added.length) console.log("New:", report.added.slice(0, 50).join(", "));
  // GitHub shows these on the run's page.
  for (const note of report.notes) console.log(process.env.GITHUB_ACTIONS ? `::warning::${note}` : note);
  await notify(report.changed);
  process.exit(0);
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
