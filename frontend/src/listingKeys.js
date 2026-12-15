export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function normalizeText(value) {
  return String(value || "")
    .replace(/&#038;/g, "&")
    .replace(/&amp;/g, "&")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
} // end normalizeText

export function listingDoneKey(job) {
  if (!job?.source || !job?.id) return "";
  return `${job.source}:${job.id}`;
} // end listingDoneKey

/* Stable identity for "the job you were just working on" — used to re-find
 * and highlight a row after visiting another tab. Falls back to
 * company+title when a listing has no source id.
 */
export function jobHighlightKey(job) {
  return (
    listingDoneKey(job) ||
    `${normalizeText(job?.company)}|${normalizeText(job?.title)}`
  );
} // end jobHighlightKey

function sameCompany(job, record) {
  const jobCompany = normalizeText(job?.company);
  const recordCompany = normalizeText(record?.company);

  if (!jobCompany || !recordCompany) return false;

  return (
    jobCompany === recordCompany ||
    jobCompany.includes(recordCompany) ||
    recordCompany.includes(jobCompany)
  );
} // end sameCompany

export function matchesDoneRecord(job, record) {
  if (!sameCompany(job, record)) return false;

  // A saved draft/company profile marks work started for that company. The
  // exact role can differ from a specific listing, so the badge says which
  // kind of record caused the match instead of claiming an exact job match.
  return Boolean(
    normalizeText(record?.role || record?.jobTitle || record?.company)
  );
} // end matchesDoneRecord

export function postedTime(job) {
  const raw =
    job?.postedAt ||
    job?.publishedAt ||
    job?.postedDate ||
    job?.publicationDate ||
    job?.date ||
    job?.createdAt;

  if (!raw) return null;

  const time = Date.parse(raw);

  if (!Number.isFinite(time) || time > Date.now() + WEEK_MS) return null;

  return time;
} // end postedTime

export function postedDateInfo(job) {
  const time = postedTime(job);

  if (time === null) return { label: "", isNew: false };

  const age = Date.now() - time;

  return {
    label: `Posted ${new Date(time).toLocaleDateString([], {
      month: "short",
      day: "numeric",
      year: "numeric"
    })}`,
    isNew: age >= 0 && age <= WEEK_MS
  };
} // end postedDateInfo

export function recentJobPreviews(jobs, limit = 4) {
  return (Array.isArray(jobs) ? jobs : [])
    .map((job) => ({ job, time: postedTime(job) }))
    .filter((entry) => entry.time !== null && Date.now() - entry.time <= WEEK_MS)
    .sort((a, b) => b.time - a.time)
    .slice(0, limit)
    .map((entry) => entry.job);
} // end recentJobPreviews
