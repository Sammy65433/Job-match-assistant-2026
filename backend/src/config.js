export const TRACKS = ["software", "data", "audio", "operations", "ai-audio", "ai", "ai-engineer", "gen-ai-engineer"];

export const DISCOVERY_TRACKS = ["software", "data", "operations", "ai-audio", "ai", "ai-engineer", "gen-ai-engineer"];

export const AREAS = ["los_angeles", "newark"];

export const AUDIO_MODES = ["in-person", "hybrid", "remote"];

export const STATUSES = [
  "saved",
  "ready",
  "applied",
  "interview",
  "closed",
  "rejected"
];

export const SOURCES = [
  "Remotive",
  "RemoteOK",
  "Hacker News",
  "Jobicy",
  "Himalayas",
  "Adzuna",
  "The Muse",
  "Jooble",
  "Greenhouse",
  "Lever",
  "Ashby",
  "SmartRecruiters",
  "Workable",
  "Arbeitnow",
  "RemoShift",
  "RemoteJobs.org",
  "We Work Remotely",
  "JSearch",
  "Careerjet",
  "USAJOBS",
  "Reed",
  "Findwork",
  "Working Nomads",
  "Freehire",
  "BeBee",
  "Teamtailor",
  "Recruitee",
  "school-board"
];

export const HOUR_MS = 60 * 60 * 1000;

function configuredRefreshHours() {
  const hours = Number(process.env.JOB_REFRESH_HOURS);
  return Number.isFinite(hours) && hours >= 1 && hours <= 168 ? hours : 12;
} // end configuredRefreshHours

export const CACHE_TTL_HOURS = configuredRefreshHours();

export const CACHE_TTL_MS = CACHE_TTL_HOURS * HOUR_MS;

/* Jooble enforces tighter request quotas than the other sources. Keep its
 * results longer and reuse the last successful response if a refresh is
 * rejected with a rate-limit error.
 */
export const JOOBLE_CACHE_MS = 120 * HOUR_MS;
export const JOOBLE_STALE_MS = 168 * HOUR_MS;

/* JSearch runs on a small monthly request quota (one request per track per
 * cache window). Keep results cached longer than other sources and keep
 * serving the last good response if the quota is exhausted. Set
 * JSEARCH_ENABLED=0 to drop the source entirely.
 */
export const JSEARCH_ENABLED = process.env.JSEARCH_ENABLED !== "0";

function configuredJsearchHours(name, fallback) {
  const hours = Number(process.env[name]);
  return Number.isFinite(hours) && hours >= 1 && hours <= 720 ? hours : fallback;
} // end configuredJsearchHours

export const JSEARCH_CACHE_MS = configuredJsearchHours("JSEARCH_CACHE_HOURS", 72) * HOUR_MS;
export const JSEARCH_STALE_MS = configuredJsearchHours("JSEARCH_STALE_HOURS", 168) * HOUR_MS;
