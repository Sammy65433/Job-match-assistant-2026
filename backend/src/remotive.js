import { CACHE_TTL_MS } from "./config.js";
import { asHttpsUrl, repairText, stripHtml } from "./text.js";
import { isAiTitle, isAiEngineerTitle, isAiAudioTitle, isGenAiEngineerTitle } from "./titles.js";

const REMOTIVE_URL = "https://remotive.com/api/remote-jobs";
const CACHE_MS = CACHE_TTL_MS;

let cachedJobs = null;
let cachedAt = 0;
let pendingFetch = null;

function validRemotiveUrl(value) {
  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" &&
      url.hostname === "remotive.com" &&
      url.pathname.startsWith("/remote-jobs/")
    );
  } catch {
    return false;
  }
}

function cleanText(value) {
  return typeof value === "string" ? value.trim() : "";
}

async function fetchJobs() {
  const response = await fetch(REMOTIVE_URL, {
    signal: AbortSignal.timeout(10000)
  });

  if (!response.ok) {
    throw new Error(`Remotive returned ${response.status}`);
  }

  const data = await response.json();

  if (!Array.isArray(data.jobs)) {
    throw new Error("Unexpected Remotive response.");
  }

  return data.jobs
    .filter((job) => validRemotiveUrl(job.url))
    .map((job) => ({
      id: String(job.id),
      title: repairText(job.title),
      company: repairText(job.company_name),
      category: cleanText(job.category),
      location: repairText(job.candidate_required_location),
      description: repairText(stripHtml(job.description)),
      companyLogo: asHttpsUrl(job.company_logo),
      url: job.url,
      source: "Remotive"
    }));
}

export async function getRemotiveJobs() {
  if (cachedJobs && Date.now() - cachedAt < CACHE_MS) {
    return cachedJobs;
  }

  if (!pendingFetch) {
    pendingFetch = fetchJobs()
      .then((jobs) => {
        cachedJobs = jobs;
        cachedAt = Date.now();
        return jobs;
      })
      .finally(() => {
        pendingFetch = null;
      });
  }

  return pendingFetch;
}

export async function getRemotiveAudioJobs(limit = 50) {
  const allJobs = await getRemotiveJobs();

  return selectRemotiveAudioJobs(allJobs, limit);
} // end getRemotiveAudioJobs

const SENIOR_TITLE =
  /\b(senior|sr\.?|staff|principal|lead|tech lead|head of|director|manager|architect)\b/i;

const SOFTWARE_TITLE =
  /\b(software|frontend|front-end|backend|back-end|full.?stack|web developer|react|javascript|node\.?js)\b/i;

const SOFTWARE_CATEGORY = /software/i;

const DATA_TITLE =
  /\b(data (engineer|engineering|scientist|analyst)|machine learning (engineer|scientist)|data scientist|data analyst|business intelligence|bi analyst|etl|analytics|insights|reporting)\b/i;

const AUDIO_TITLE =
  /\b(audio|sound|music|produc(?:er|tion)|mix(?:ing)?|record(?:ing)?|composer|dsp|voic(?:e|es)?|sound design)\b/i;

const OPS_TITLE =
  /\b(operations? (analyst|associate|coordinator|specialist|manager|lead)|client (operations?|services?|success|support)|account (operations?|manager|coordinator|executive|specialist)|business operations?|office operations?|project coordinator|program coordinator|production coordinator|post-?production|studio (manager|coordinator|operations?|assistant)|music (supervisor|coordinator)|implementation (analyst|specialist|coordinator)|customer (service|success|support|operations?)|client servicing|trade operations?|settlements?|reconciliation)\b/i;

export function selectRemotiveJobs(jobs, track, limit = 100) {
  if (
    track !== "software" &&
    track !== "data" &&
    track !== "audio" &&
    track !== "operations" &&
    track !== "ai-audio" &&
    track !== "ai" &&
    track !== "ai-engineer" &&
    track !== "gen-ai-engineer"
  ) {
    return [];
  } // end if invalid track

  return jobs
    .filter((job) => {
      if (SENIOR_TITLE.test(job.title)) return false;

      if (track === "software") {
        return (
          SOFTWARE_CATEGORY.test(job.category) &&
          SOFTWARE_TITLE.test(job.title)
        );
      } // end if software

      if (track === "operations") {
        return OPS_TITLE.test(job.title);
      } // end if operations

      if (track === "ai-audio") {
        return isAiAudioTitle(job.title);
      } // end if ai-audio

      if (track === "ai") {
        return isAiTitle(job.title);
      } // end if ai

      if (track === "ai-engineer") {
        return isAiEngineerTitle(job.title);
      } // end if ai-engineer

      if (track === "gen-ai-engineer") {
        return isGenAiEngineerTitle(job.title);
      } // end if gen-ai-engineer

      return DATA_TITLE.test(job.title);
    }) // end filter
    .slice(0, limit);
} // end selectRemotiveJobs

export function selectRemotiveAudioJobs(jobs, limit = 50) {
  if (!Array.isArray(jobs)) return [];

  return jobs
    .filter((job) => !SENIOR_TITLE.test(job.title))
    .filter((job) => AUDIO_TITLE.test(job.title))
    .slice(0, limit);
} // end selectRemotiveAudioJobs
