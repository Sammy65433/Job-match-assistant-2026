const JOOBLE_URL = "https://jooble.org/api";

const KEYWORDS = {
  software: "software developer",
  data: "data analyst entry level",
  audio: "audio engineer",
  ai: "machine learning engineer",
  "ai-engineer": "ai engineer",
  "gen-ai-engineer": "generative ai engineer entry level",
  operations: "operations analyst",
  "ai-audio": "ai audio engineer"
}; // end KEYWORDS

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Jooble rate-limits bursts: a full discovery refresh fires ~25 calls in a
// few seconds. Serialize them with a minimum gap so refreshes don't 429.
const JOOBLE_MIN_GAP_MS = 1100;
let joobleQueue = Promise.resolve();
let lastJoobleCallAt = 0;

function throttleJooble(fn) {
  const run = joobleQueue.then(async () => {
    const wait = JOOBLE_MIN_GAP_MS - (Date.now() - lastJoobleCallAt);

    if (wait > 0) await sleep(wait);

    lastJoobleCallAt = Date.now();
    return fn();
  });

  joobleQueue = run.catch(() => {});
  return run;
} // end throttleJooble

function stripHtml(value) {
  return typeof value === "string"
    ? value
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 8000)
    : "";
} // end stripHtml

export async function getJoobleJobs({ track, location, remote = false, hybrid = false }) {
  return throttleJooble(() => fetchJoobleJobs({ track, location, remote, hybrid }));
} // end getJoobleJobs

async function fetchJoobleJobs({ track, location, remote = false, hybrid = false }) {
  const apiKey = process.env.JOOBLE_API_KEY;

  if (!apiKey) {
    throw new Error("Jooble API key is not configured.");
  } // end if no key

  const base = KEYWORDS[track];

  if (!base) return [];

  const payload = JSON.stringify({
    keywords: remote ? `remote ${base}` : hybrid ? `hybrid ${base}` : base,
    location,
    radius: "40",
    page: "1"
  });
  let response;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    response = await fetch(`${JOOBLE_URL}/${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      signal: AbortSignal.timeout(10000)
    });

    if (response.ok) break;

    const retryable = response.status === 429 || response.status >= 500;

    if (!retryable || attempt === 1) {
      throw new Error(`Jooble returned ${response.status}`);
    } // end if no retry

    const retryAfterHeader = response.headers.get("retry-after");
    const retryAfter =
      retryAfterHeader === null ? NaN : Number(retryAfterHeader);
    const delay = Number.isFinite(retryAfter)
      ? Math.min(Math.max(retryAfter * 1000, 250), 2000)
      : 1000;

    await new Promise((resolve) => setTimeout(resolve, delay));
  } // end retry loop

  const data = await response.json();

  if (!Array.isArray(data.jobs)) {
    throw new Error("Unexpected Jooble response.");
  } // end if unexpected

  return data.jobs
    .filter((job) => typeof job.link === "string" && /^https:\/\//i.test(job.link))
    .map((job) => ({
      id: `jooble-${job.id || job.link}`,
      title: stripHtml(job.title),
      company: stripHtml(job.company) || "Company not listed",
      location: stripHtml(job.location),
      description: stripHtml(job.snippet),
      url: job.link,
      source: "Jooble"
    })); // end map
} // end getJoobleJobs