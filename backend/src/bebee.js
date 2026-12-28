import { repairText, stripHtml } from "./text.js";

const SEARCH_URL = "https://bebee.com/api/jobs";
const PAGE_SIZE = 20;
const PAGE_COUNT = 5;

const TRACK_QUERY = {
  software: "software engineer entry level",
  data: "data analyst entry level",
  ai: "AI engineer entry level",
  "ai-engineer": "machine learning engineer entry level",
  "gen-ai-engineer": "generative ai engineer entry level",
  operations: "operations analyst",
  "ai-audio": "audio machine learning"
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isRetriable(err) {
  return err.name === "TimeoutError" || err.name === "AbortError" ||
    /returned (429|5\d\d)/.test(err.message || "");
} // end isRetriable

async function fetchJson(url) {
  let lastErr;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0" },
        signal: AbortSignal.timeout(20000)
      });

      if (!response.ok) {
        throw new Error(`BeBee returned ${response.status}`);
      } // end if not ok

      return await response.json();
    } catch (err) {
      lastErr = err;
      if (!isRetriable(err) || attempt === 1) throw err;
      await sleep(1000);
    } // end try/catch
  } // end for attempts

  throw lastErr;
} // end fetchJson

function salaryText(job) {
  const min = job.remuneration_min;
  const max = job.remuneration_max;

  if (typeof min !== "number" && typeof max !== "number") return "";

  const currency =
    typeof job.remuneration_currency === "string"
      ? job.remuneration_currency
      : "";
  const period =
    typeof job.remuneration_period === "string"
      ? ` ${job.remuneration_period}`
      : "";
  const range =
    typeof min === "number" && typeof max === "number"
      ? `${min}–${max}`
      : typeof min === "number"
        ? `from ${min}`
        : `up to ${max}`;

  return `${currency} ${range}${period}`.replace(/\s+/g, " ").trim();
} // end salaryText

function normalize(job) {
  const slug =
    typeof job.frozen_slug === "string" && job.frozen_slug
      ? job.frozen_slug
      : job.id;

  return {
    id: `bebee-${job.id}`,
    title: repairText(job.title || ""),
    company:
      repairText(job.publisher_name || "") ||
      repairText(job.source_name || "") ||
      "Company not listed",
    location: repairText(job.location_name || ""),
    description: repairText(stripHtml(job.description || "")),
    postedAt: typeof job.started_date === "string" ? job.started_date : "",
    employmentType:
      typeof job.contract_type === "string" ? job.contract_type : "",
    salary: salaryText(job),
    url: `https://bebee.com/us/jobs/${encodeURIComponent(slug)}`,
    source: "BeBee"
  };
} // end normalize

/* Search results only carry a ~300-char snippet; the detail endpoint returns
 * the full posting, which match scoring needs. Accepts a job URL or slug. */
export async function getBeBeeJobDescription(jobUrl) {
  const slug = String(jobUrl || "")
    .split("/jobs/")[1]
    ?.split(/[?#]/)[0];

  if (!slug) return "";

  const candidates = [];
  const sep = slug.lastIndexOf("--");

  if (sep !== -1) candidates.push(slug.slice(sep + 2));
  candidates.push(slug);

  for (const id of candidates) {
    try {
      const data = await fetchJson(
        `${SEARCH_URL}/${encodeURIComponent(id)}`
      );
      const text = repairText(stripHtml(data?.description || ""));

      if (text) return text;
    } catch {
      // try the next candidate id
    }
  } // end for candidates

  return "";
} // end getBeBeeJobDescription

export async function getBeBeeJobs(track) {
  const query = TRACK_QUERY[track];

  if (!query) {
    throw new Error("Choose a valid discovery track.");
  } // end if invalid track

  const jobs = [];

  for (let page = 0; page < PAGE_COUNT; page++) {
    const url = new URL(SEARCH_URL);
    url.searchParams.set("q", query);
    url.searchParams.set("country", "us");
    url.searchParams.set("remote", "true");
    url.searchParams.set("page", String(page));

    const data = await fetchJson(url);
    const batch = Array.isArray(data?.jobs) ? data.jobs : [];

    jobs.push(...batch);

    if (batch.length < PAGE_SIZE) break;
    if (page < PAGE_COUNT - 1) await sleep(250);
  } // end for pages

  return jobs
    .filter((job) => job && !job.is_duplicate)
    .map(normalize)
    .filter((job) => job.id !== "bebee-" && job.url.includes("/jobs/"));
} // end getBeBeeJobs
