import { cached, cachedWithFallback } from "./cache.js";
import { getMuseJobs } from "./muse.js";
import { getAllBoardJobs } from "./boards.js";
import { COMPANY_BOARDS } from "../data/companyBoards.js";
import { searchAdzunaJobs } from "./adzuna.js";
import { getCareerjetJobs } from "./careerjet.js";
import { getJoobleJobs } from "./jooble.js";
import { runLoaders, statsKey } from "./loaders.js";
import { titleMatchesTrack, SENIOR_TITLE } from "./discover.js";
import { jobLevel } from "./titles.js";
import { detectIndustries } from "./industries.js";
import { repairText } from "./text.js";
import { detectWorkMode } from "./workMode.js";
import {
  CACHE_TTL_MS,
  JOOBLE_CACHE_MS,
  JOOBLE_STALE_MS
} from "./config.js";

const AREAS = {
  los_angeles: {
    joobleLocation: "Los Angeles, CA",
    museLocations: ["Los Angeles, CA"],
    keywords: [
      "los angeles", "santa monica", "culver city", "burbank",
      "pasadena", "glendale", "long beach", "el segundo", "hollywood"
    ]
  },
  newark: {
    joobleLocation: "Newark, NJ",
    museLocations: ["Newark, NJ", "New York, NY"],
    keywords: [
      "newark", "new york", "nyc", "brooklyn", "manhattan",
      "jersey city", "hoboken", "queens", "bronx"
    ]
  }
}; // end AREAS

const ADZUNA_QUERY = {
  software: "software developer",
  data: "data analyst entry level",
  operations: "operations analyst",
  "ai-audio": "audio machine learning",
  ai: "machine learning engineer",
  "ai-engineer": "ai engineer",
  "gen-ai-engineer": "generative ai engineer entry level"
}; // end ADZUNA_QUERY

function inArea(location, area) {
  const text = String(location || "").toLowerCase();
  return AREAS[area].keywords.some((word) => text.includes(word));
} // end inArea

function classifyJob(job, track) {
  const fixed = {
    ...job,
    title: repairText(job.title),
    company: repairText(job.company),
    location: repairText(job.location),
    description: repairText(job.description)
  };
  const title = fixed.title.trim();

  if (!title || SENIOR_TITLE.test(title)) return null;
  if (!titleMatchesTrack(title, track)) return null;

  const level = jobLevel(fixed);

  return {
    ...fixed,
    title,
    workMode: detectWorkMode(fixed),
    industries: detectIndustries(fixed),
    level,
    levelGroup:
      level === "entry-level" ? "explicit-entry-level" : "level-unspecified"
  };
} // end classifyJob

export async function discoverHybridJobs(track, area, mode = "hybrid") {
  if (
    (track !== "software" &&
      track !== "data" &&
      track !== "operations" &&
      track !== "ai-audio" &&
      track !== "ai" &&
      track !== "ai-engineer") ||
    !AREAS[area] ||
    (mode !== "hybrid" && mode !== "in-person")
  ) {
    throw new Error("Choose a valid track, area, and mode.");
  } // end if invalid

  const loaders = [
    {
      name: "Adzuna",
      run: () =>
        searchAdzunaJobs(
          `${ADZUNA_QUERY[track]}${mode === "hybrid" ? " hybrid" : ""}`,
          area
        )
    },
    {
      name: "The Muse",
      run: () =>
        cached(`muse-${track}-${area}`, CACHE_TTL_MS, () =>
          getMuseJobs({ track, location: AREAS[area].museLocations })
        )
    },
    {
      name: "Jooble",
      run: () =>
        cachedWithFallback(
          `jooble-${track}-${area}-${mode}`,
          JOOBLE_CACHE_MS,
          JOOBLE_STALE_MS,
          () =>
            getJoobleJobs({
              track,
              location: AREAS[area].joobleLocation,
              hybrid: mode === "hybrid"
            })
        )
    },
    {
      name: "Company boards",
      run: async () => {
        const { jobs, errors } = await cached("boards-all", CACHE_TTL_MS, () =>
          getAllBoardJobs(COMPANY_BOARDS)
        );

        return {
          jobs: jobs.filter((job) => inArea(job.location, area)),
          errors
        };
      } // end run
    }
  ]; // end loaders

  if (process.env.CAREERJET_AFFID) {
    loaders.push({
      name: "Careerjet",
      run: () => getCareerjetJobs(track, area)
    });
  } // end if Careerjet configured

  const { jobs, errors, stats } = await runLoaders(loaders);
  const seen = new Set();

  const filteredJobs = jobs
    .filter(
      (job) =>
        job && typeof job.url === "string" && /^https:\/\//i.test(job.url)
    ) // end filter url
    .map((job) => classifyJob(job, track))
    .filter(Boolean)
    .filter((job) => job.workMode === mode)
    .filter((job) => {
      const key = `${job.title}|${job.company || ""}`.trim().toLowerCase();

      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }) // end filter dedupe
    .sort((a, b) => {
      const aEntry = a.levelGroup === "explicit-entry-level" ? 0 : 1;
      const bEntry = b.levelGroup === "explicit-entry-level" ? 0 : 1;
      return aEntry - bEntry;
    }); // end sort

  filteredJobs.forEach((job) => {
    const key = statsKey(job);
    if (stats[key]) stats[key].kept += 1;
  }); // end forEach kept

  return { jobs: filteredJobs, errors, stats };
} // end discoverHybridJobs