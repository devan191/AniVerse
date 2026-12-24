/** After "npx lhci autorun": every page's figures in one table, and what broke a budget. GitHub shows both on the run's page. */
import { appendFileSync, existsSync, readdirSync, readFileSync } from "node:fs";

const folder = ".lighthouseci";
const read = (file) => JSON.parse(readFileSync(`${folder}/${file}`, "utf8"));
const middle = (numbers) => numbers.sort((a, b) => a - b)[Math.floor(numbers.length / 2)];

const pages = new Map();
for (const file of readdirSync(folder).filter((name) => /^lhr-.*\.json$/.test(name))) {
  const report = read(file);
  const path = new URL(report.requestedUrl).pathname;
  pages.set(path, [...(pages.get(path) ?? []), report]);
}
const rows = [...pages].map(([path, runs]) => {
  const audit = (id) => middle(runs.map((run) => run.audits[id].numericValue));
  const seconds = (id) => `${(audit(id) / 1000).toFixed(1)} s`;
  return [path, Math.round(middle(runs.map((run) => run.categories.performance.score * 100))), seconds("first-contentful-paint"), seconds("largest-contentful-paint"),
    `${Math.round(audit("total-blocking-time"))} ms`, audit("cumulative-layout-shift").toFixed(3), Math.round(middle(runs.map((run) => run.environment.benchmarkIndex)))];
});
const heads = ["Page", "Score", "First paint", "Largest paint", "Blocking", "Shift", "Machine speed"];
const table = [heads, heads.map(() => "---"), ...rows].map((row) => `| ${row.join(" | ")} |`).join("\n");
console.log(table);

// What moved on each page, so that a jump can be traced from here.
for (const [path, [run]] of pages)
  for (const { node, score } of run.audits["layout-shifts"]?.details?.items?.slice(0, 3) ?? [])
    if (score > 0.01) console.log(`${process.env.GITHUB_ACTIONS ? "::notice title=Moved::" : ""}${path} ${score.toFixed(3)} ${node?.selector} "${(node?.nodeLabel ?? "").slice(0, 60).replaceAll("\n", " ")}"`);

if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${table}\n`);
if (process.env.GITHUB_ACTIONS) console.log(`::notice title=Speed::${table.replaceAll("\n", "%0A")}`);
for (const { level, passed, url, auditId, auditProperty, actual, expected, values } of existsSync(`${folder}/assertion-results.json`) ? read("assertion-results.json") : [])
  if (!passed && level === "error")
    console.log(`${process.env.GITHUB_ACTIONS ? "::error title=Over budget::" : ""}${new URL(url).pathname} ${[auditId, auditProperty].flat().filter(Boolean).join(" ")}: ${actual}, allowed ${expected} (runs: ${values.join(", ")})`);
