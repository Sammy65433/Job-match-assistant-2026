import { repairText, stripHtml } from "./text.js";

const SEARCH_URL = "https://freehire.me/api/v1/jobs/search";
const PAGE_SIZE = 100;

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
        signal: AbortSignal.timeout(20000)
      });

      if (!response.ok) {
        throw new Error(`Freehire returned ${response.status}`);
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

function httpsUrl(value) {
  return typeof value === "string" && /^https:\/\//i.test(value)
    ? value
    : "";
} // end httpsUrl

function normalize(job) {
  return {
    id: `freehire-${job.public_slug || job.external_id || ""}`,
    title: repairText(job.title || ""),
    company: repairText(job.company || "") || "Company not listed",
    location: repairText(job.location || ""),
    description: repairText(stripHtml(job.description || "")),
    postedAt: typeof job.posted_at === "string" ? job.posted_at : "",
    employmentType:
      typeof job.employment_type === "string" ? job.employment_type : "",
    skills: Array.isArray(job.skills) ? job.skills : [],
    url: httpsUrl(job.apply_url) || httpsUrl(job.url),
    source: "Freehire"
  };
} // end normalize

export async function getFreeHireJobs(track) {
  const query = TRACK_QUERY[track];

  if (!query) {
    throw new Error("Choose a valid discovery track.");
  } // end if invalid track

  const url = new URL(SEARCH_URL);
  url.searchParams.set("q", query);
  url.searchParams.set("work_mode", "remote");
  url.searchParams.set("is_tech", "tech");
  url.searchParams.set("sort", "posted_at");
  url.searchParams.set("order", "desc");
  url.searchParams.set("limit", String(PAGE_SIZE));

  const data = await fetchJson(url);
  const jobs = Array.isArray(data?.data) ? data.data : [];

  return jobs.map(normalize).filter((job) => job.id !== "freehire-");
} // end getFreeHireJobs
