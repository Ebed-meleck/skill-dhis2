// Checks every external link in the documentation. Two attempts, 20 s each.
import { readFile, readdir } from "node:fs/promises";

const base = new URL("../", import.meta.url);
const pages = ["README.md", "SKILL.md", ...(await readdir(new URL("references/", base))).map((f) => `references/${f}`)];
const urls = new Set();
for (const page of pages)
  for (const [url] of (await readFile(new URL(page, base), "utf8")).matchAll(/https?:\/\/[^\s)>"'`]+/g)) urls.add(url);

async function check(url) {
  let problem;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
      await response.body?.cancel();
      if (response.ok) return null;
      problem = `HTTP ${response.status}`;
    } catch (error) {
      problem = error.cause?.code ?? error.name;
    }
  }
  return `${problem} ${url}`;
}

const failures = (await Promise.all([...urls].map(check))).filter(Boolean);
console.log(`${urls.size - failures.length}/${urls.size} links respond`);
for (const failure of failures) console.error(failure);
process.exitCode = failures.length ? 1 : 0;
