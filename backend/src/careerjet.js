import { cached } from "./cache.js";
import { repairText, stripHtml } from "./text.js";

/* Careerjet public job search API. Free with an affiliate ID
 * (CAREERJET_AFFID). Results cached for 12 hours.
 */
const CAREERJET_URL = "https://public.api.careerjet.net/search";
const CAREERJET_CACHE_MS = 12 * 60 * 60 * 1000;

const TRACK_KEYWORDS = {
  software: "software engineer",
  data: "data analyst",
  ai: "artificial intelligence engineer",
  "ai-engineer": "machine learning engineer",
  "gen-ai-engineer": "generative ai engineer",
  operations: "operations analyst",
  "ai-audio": "audio machine learning"
};

const AREA_LOCATION = {
  los_angeles: "Los Angeles, CA",
  newark: "Newark, NJ"
};

function salaryLabel(job) {
  const salary = String(job?.salary || "").trim();
  return salary || "";
} // end salaryLabel

export async function getCareerjetJobs(track, area) {
  const affid = process.env.CAREERJET_AFFID;

  if (!affid) {
    throw new Error("CAREERJET_AFFID is not configured.");
  } // end if missing affid

  const keywords = TRACK_KEYWORDS[track];
  const location = AREA_LOCATION[area];

  if (!keywords || !location) {
    throw new Error("Choose a valid track and area.");
  } // end if invalid

  return cached(`careerjet-${track}-${area}`, CAREERJET_CACHE_MS, async () => {
    const url = new URL(CAREERJET_URL);
    url.searchParams.set("keywords", keywords);
    url.searchParams.set("location", location);
    url.searchParams.set("pagesize", "30");
    url.searchParams.set("locale_code", "en_US");
    url.searchParams.set("affid", affid);

    const response = await fetch(url, {
      signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
      throw new Error(`Careerjet returned ${response.status}`);
    } // end if not ok

    const data = await response.json();
    const list = Array.isArray(data?.jobs) ? data.jobs : [];

    return list
      .map((job) => ({
        id: `careerjet-${job.url || job.title}`,
        title: repairText(job.title || ""),
        company: repairText(job.company || "") || "Company not listed",
        location: repairText(
          Array.isArray(job.locations) ? job.locations.join(", ") : ""
        ) || location,
        description: stripHtml(repairText(job.description || "")),
        postedAt: job.date ? new Date(job.date).toISOString() : null,
        salary: salaryLabel(job),
        url:
          typeof job.url === "string" && /^https:\/\//i.test(job.url)
            ? job.url
            : null,
        source: "Careerjet"
      }))
      .filter((job) => job.url && job.title);
  });
} // end getCareerjetJobs
