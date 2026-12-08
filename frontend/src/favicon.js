/* Google favicon service: free, no API key. We only use it when we can
 * derive a real company domain — never for ATS/board hosts, which would
 * show the platform's icon instead of the employer's. */
const FAVICON_ENDPOINT = "https://www.google.com/s2/favicons";

const SKIP_HOSTS = [
  "greenhouse.io",
  "lever.co",
  "workable.com",
  "myworkdayjobs.com",
  "smartrecruiters.com",
  "ashbyhq.com",
  "bamboohr.com",
  "jobvite.com",
  "icims.com",
  "taleo.net",
  "successfactors",
  "oraclecloud.com",
  "applytojob.com",
  "recruitee.com",
  "personio",
  "teamtailor",
  "breezy.hr",
  "rippling-ats",
  "adp.com",
  "ukg",
  "dayforce",
  "zohorecruit",
  "freshteam",
  "comeet",
  "gem.com",
  "paylocity",
  "ultipro",
  "zenefits",
  "indeed.com",
  "linkedin.com",
  "glassdoor",
  "ziprecruiter",
  "monster.com",
  "simplyhired",
  "careerbuilder",
  "dice.com",
  "remotive",
  "remoteok",
  "weworkremotely",
  "hackernews",
  "ycombinator",
  "jobicy",
  "himalayas",
  "adzuna",
  "themuse",
  "jooble",
  "arbeitnow",
  "remoshift",
  "remotejobs",
  "usajobs",
  "reed.co.uk",
  "findwork",
  "jsearch",
  "rapidapi",
  "careerjet",
  "wwr"
];

function hostnameOf(value) {
  const raw = String(value || "").trim();

  if (!raw) return "";

  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return url.hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  } // end catch
} // end hostnameOf

function isSkippable(host) {
  return SKIP_HOSTS.some((skip) => host === skip || host.endsWith(`.${skip}`));
} // end isSkippable

/* Returns a Google favicon URL for a company domain/URL, or null when the
 * host is a job board / ATS we don't want to represent. */
export function faviconUrl(value) {
  const host = hostnameOf(value);

  if (!host || isSkippable(host)) return null;

  return `${FAVICON_ENDPOINT}?domain=${encodeURIComponent(host)}&sz=64`;
} // end faviconUrl

/* Best logo source for a discovered job: explicit companyLogo first, then
 * a favicon guessed from the apply URL's domain. */
export function jobLogo(job) {
  if (job?.companyLogo && /^https:\/\//i.test(job.companyLogo)) {
    return job.companyLogo;
  } // end if logo

  return faviconUrl(job?.url);
} // end jobLogo
