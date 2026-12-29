/* Jobicy unified jobs endpoint. Works without a key on the free tier; when
 * JOBICY_API_KEY is set we send it as a Bearer token for the paid tier.
 * Docs: https://jobi.cy/apidocs
 */

function markdownToText(markdown) {
  return String(markdown || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\[\d+\]/g, "$1")
    .replace(/^\[\d+\]:\s*\S+.*$/gm, "")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*>\s?/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\s+\n/g, "\n")
    .trim()
    .slice(0, 10000);
} // end markdownToText

function formatSalary(job) {
  const min = Number(job.salaryMin);
  const max = Number(job.salaryMax);

  if (!Number.isFinite(min) && !Number.isFinite(max)) return "";

  const currency =
    typeof job.salaryCurrency === "string" && job.salaryCurrency
      ? job.salaryCurrency
      : "USD";
  const period =
    typeof job.salaryPeriod === "string" && job.salaryPeriod
      ? `/${job.salaryPeriod.replace(/ly$/, "")}`
      : "";

  const fmt = (value) =>
    Number.isFinite(value)
      ? `${currency} ${Math.round(value).toLocaleString("en-US")}`
      : "";

  if (Number.isFinite(min) && Number.isFinite(max) && min !== max) {
    return `${fmt(min)} – ${fmt(max)}${period}`;
  }

  return `${fmt(min || max)}${period}`;
} // end formatSalary

function employmentType(job) {
  const raw = Array.isArray(job.jobType) ? job.jobType[0] : job.jobType;

  if (typeof raw !== "string" || !raw.trim()) return "";

  return raw.trim().toUpperCase().replace(/[\s-]+/g, "_");
} // end employmentType

export async function getJobicyJobs(track) {
  const tags = {
    software: "javascript",
    data: "sql",
    ai: "python",
    "ai-engineer": "python",
    "gen-ai-engineer": "python",
    operations: "operations",
    "ai-audio": "audio"
  };
  const tag = tags[track] ?? "javascript";
  const url = `https://jobicy.com/api/jobs?count=50&tag=${encodeURIComponent(tag)}`;

  const headers = {};
  const apiKey = process.env.JOBICY_API_KEY;

  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const response = await fetch(url, { headers });

  if (!response.ok) {
    throw new Error(`Jobicy returned ${response.status}`);
  } // end if not ok

  const data = await response.json();
  const list = Array.isArray(data.jobs) ? data.jobs : [];

  return list.map((job) => {
    const geo =
      typeof job.jobGeo === "string" && job.jobGeo.trim()
        ? job.jobGeo.trim()
        : "";

    return {
      id: `jobicy-${job.id}`,
      title: job.jobTitle || job.title || "",
      company: job.companyName || "",
      location: geo ? `Remote · ${geo}` : "Remote",
      url: job.url,
      description: markdownToText(job.jobDescription),
      salary: formatSalary(job),
      employmentType: employmentType(job),
      workMode: "remote",
      publishedAt: job.pubDate || "",
      source: "Jobicy"
    };
  }); // end map
} // end getJobicyJobs
