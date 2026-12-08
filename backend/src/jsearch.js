import { cached } from "./cache.js";
import { CACHE_TTL_MS } from "./config.js";
import { repairText, stripHtml } from "./text.js";

/* JSearch via RapidAPI aggregates Indeed, LinkedIn, Glassdoor, and
 * ZipRecruiter. Free tier is ~200 requests/month, so results are cached
 * for 24 hours and only fetched once per track per day.
 */
const JSEARCH_URL = "https://jsearch.p.rapidapi.com/search";
const JSEARCH_HOST = "jsearch.p.rapidapi.com";
const JSEARCH_CACHE_MS = 24 * 60 * 60 * 1000;

const TRACK_QUERY = {
  software: "software engineer entry level",
  data: "data analyst entry level",
  ai: "AI engineer entry level",
  "ai-engineer": "machine learning engineer entry level"
};

const COUNTRY = "us";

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

export async function getJSearchJobs(track) {
  const apiKey = process.env.RAPIDAPI_KEY;

  if (!apiKey) {
    throw new Error("RAPIDAPI_KEY is not configured.");
  } // end if missing key

  const query = TRACK_QUERY[track];

  if (!query) {
    throw new Error("Choose a valid discovery track.");
  } // end if invalid track

  return cached(`jsearch-${track}`, JSEARCH_CACHE_MS, async () => {
    const url = new URL(JSEARCH_URL);
    url.searchParams.set("query", query);
    url.searchParams.set("page", "1");
    url.searchParams.set("num_pages", "1");
    url.searchParams.set("date_posted", "month");
    url.searchParams.set("country", COUNTRY);

    const response = await fetch(url, {
      signal: AbortSignal.timeout(15000),
      headers: {
        "x-rapidapi-key": apiKey,
        "x-rapidapi-host": JSEARCH_HOST
      }
    });

    if (!response.ok) {
      throw new Error(`JSearch returned ${response.status}`);
    } // end if not ok

    const data = await response.json();
    const list = Array.isArray(data?.data) ? data.data : [];

    return list
      .filter((job) => job?.job_is_remote === true)
      .map((job) => ({
        id: `jsearch-${job.job_id || job.job_apply_link || job.job_title}`,
        title: repairText(job.job_title || ""),
        company: repairText(job.employer_name || "") || "Company not listed",
        location: repairText(remoteLabel(job)),
        description: stripHtml(repairText(job.job_description || "")),
        postedAt: postedAt(job),
        url:
          typeof job.job_apply_link === "string" &&
          /^https:\/\//i.test(job.job_apply_link)
            ? job.job_apply_link
            : null,
        source: "JSearch"
      }))
      .filter((job) => job.url && job.title);
  });
} // end getJSearchJobs
