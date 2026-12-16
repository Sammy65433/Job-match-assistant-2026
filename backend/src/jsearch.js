import { cachedWithFallback } from "./cache.js";
import { JSEARCH_CACHE_MS, JSEARCH_STALE_MS } from "./config.js";
import { repairText, stripHtml } from "./text.js";

/* JSearch aggregates Google for Jobs (Indeed, LinkedIn, Glassdoor,
 * ZipRecruiter, etc.). Two ways to call it:
 *   1. Direct OpenWeb Ninja API — OPENWEBNINJA_API_KEY (ak_... key)
 *   2. RapidAPI proxy — RAPIDAPI_KEY (x-rapidapi-key header)
 * Results are cached for 72 hours (JSEARCH_CACHE_HOURS) with a 7-day stale
 * fallback (JSEARCH_STALE_HOURS) to stretch the monthly quota.
 */
const DIRECT_URL = "https://api.openwebninja.com/jsearch/search-v2";
const RAPIDAPI_URL = "https://jsearch.p.rapidapi.com/search-v2";
const RAPIDAPI_HOST = "jsearch.p.rapidapi.com";

const TRACK_QUERY = {
  software: "software engineer entry level",
  data: "data analyst entry level",
  ai: "AI engineer entry level",
  "ai-engineer": "machine learning engineer entry level",
  "gen-ai-engineer": "generative ai engineer entry level",
  operations: "operations analyst entry level",
  "ai-audio": "audio machine learning engineer"
};

const COUNTRY = "us";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isRetriable(err) {
  return err.name === "TimeoutError" || err.name === "AbortError" ||
    /returned 5\d\d/.test(err.message || "");
} // end isRetriable

async function fetchJson(url, headers) {
  let lastErr;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(20000),
        headers
      });

      if (!response.ok) {
        throw new Error(`JSearch returned ${response.status}`);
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

function remoteLabel(job) {
  if (job?.job_is_remote === true) return "Remote";

  const parts = [job?.job_city, job?.job_state, job?.job_country]
    .map((part) => String(part || "").trim())
    .filter(Boolean);

  return parts.length ? parts.join(", ") : "Location not specified";
} // end remoteLabel

function postedAt(job) {
  const raw = job?.job_posted_at_datetime_utc;
  if (!raw) return null;

  const date = new Date(raw);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
} // end postedAt

function salaryLabel(job) {
  const min = Number(job?.job_min_salary);
  const max = Number(job?.job_max_salary);

  if (Number.isFinite(min) && Number.isFinite(max) && min > 0 && max > 0) {
    return `$${min.toLocaleString()}–$${max.toLocaleString()}`;
  } // end if range

  const single = Number.isFinite(min) && min > 0 ? min : max;
  return Number.isFinite(single) && single > 0
    ? `From $${single.toLocaleString()}`
    : "";
} // end salaryLabel

function normalize(job) {
  return {
    id: `jsearch-${job.job_id || job.job_apply_link || job.job_title}`,
    title: repairText(job.job_title || ""),
    company:
      repairText(job.employer_name || "") || "Company not listed",
    companyLogo:
      typeof job.employer_logo === "string" &&
      /^https:\/\//i.test(job.employer_logo)
        ? job.employer_logo
        : "",
    location: repairText(remoteLabel(job)),
    description: stripHtml(repairText(job.job_description || "")),
    postedAt: postedAt(job),
    salary: salaryLabel(job),
    url:
      typeof job.job_apply_link === "string" &&
      /^https:\/\//i.test(job.job_apply_link)
        ? job.job_apply_link
        : null,
    source: "JSearch"
  };
} // end normalize

async function fetchDirect(query, apiKey) {
  const url = new URL(DIRECT_URL);
  url.searchParams.set("query", query);
  url.searchParams.set("country", COUNTRY);
  url.searchParams.set("num_pages", "1");
  url.searchParams.set("work_from_home", "true");
  url.searchParams.set("date_posted", "month");

  const data = await fetchJson(url, { "X-API-Key": apiKey });
  const jobs = Array.isArray(data?.data?.jobs)
    ? data.data.jobs
    : Array.isArray(data?.data)
      ? data.data
      : [];

  return jobs.map(normalize);
} // end fetchDirect

async function fetchRapidApi(query, apiKey) {
  const url = new URL(RAPIDAPI_URL);
  url.searchParams.set("query", query);
  url.searchParams.set("country", COUNTRY);
  url.searchParams.set("num_pages", "1");
  url.searchParams.set("date_posted", "month");
  url.searchParams.set("work_from_home", "true");

  const data = await fetchJson(url, {
    "x-rapidapi-key": apiKey,
    "x-rapidapi-host": RAPIDAPI_HOST
  });
  const jobs = Array.isArray(data?.data?.jobs)
    ? data.data.jobs
    : Array.isArray(data?.data)
      ? data.data
      : [];

  return jobs.map(normalize);
} // end fetchRapidApi

export async function getJSearchJobs(track) {
  const query = TRACK_QUERY[track];

  if (!query) {
    throw new Error("Choose a valid discovery track.");
  } // end if invalid track

  return cachedWithFallback(
    `jsearch-${track}`,
    JSEARCH_CACHE_MS,
    JSEARCH_STALE_MS,
    async () => {
      if (process.env.OPENWEBNINJA_API_KEY) {
        return fetchDirect(query, process.env.OPENWEBNINJA_API_KEY);
      } // end if direct key

      if (process.env.RAPIDAPI_KEY) {
        return fetchRapidApi(query, process.env.RAPIDAPI_KEY);
      } // end if rapidapi key

      throw new Error("No JSearch API key configured.");
    }
  );
} // end getJSearchJobs
