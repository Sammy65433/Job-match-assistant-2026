import { Router } from "express";

import { discoverAudioJobs } from "../audio.js";
import { getCompanyJobs } from "../companyJobs.js";
import { AREAS, AUDIO_MODES, DISCOVERY_TRACKS } from "../config.js";
import { discoverRemoteJobs } from "../discover.js";
import { discoverHybridJobs } from "../hybrid.js";
import { INDUSTRIES, detectIndustries } from "../industries.js";
import { jobLevel } from "../titles.js";
import { getRefreshStatus } from "../refresh.js";
import { scoringStatus, withScores } from "../scoringEngine.js";
import { parseSkillsQuery } from "../validation.js";

const router = Router();

const LEVELS = ["entry-level", "other"];

function filterParams(query) {
  const industry =
    typeof query.industry === "string" ? query.industry.trim() : "";
  const level = typeof query.level === "string" ? query.level.trim() : "";

  return { industry, level };
} // end filterParams

function filtersValid({ industry, level }) {
  return (
    (!industry || INDUSTRIES.includes(industry)) &&
    (!level || LEVELS.includes(level))
  );
} // end filtersValid

function applyJobFilters(jobs, { industry, level }) {
  return jobs.filter((job) => {
    if (industry) {
      const industries = Array.isArray(job.industries)
        ? job.industries
        : detectIndustries(job);

      if (!industries.includes(industry)) return false;
    } // end if industry

    if (level) {
      const jobLevelValue =
        typeof job.level === "string" ? job.level : jobLevel(job);

      if (jobLevelValue !== level) return false;
    } // end if level

    return true;
  }); // end filter
} // end applyJobFilters

function refreshedAt() {
  return getRefreshStatus().lastRefreshAt;
} // end refreshedAt

function refreshTtlHours() {
  return getRefreshStatus().ttlHours;
} // end refreshTtlHours

function jobPostedTime(job) {
  const raw =
    job?.postedAt ||
    job?.publishedAt ||
    job?.postedDate ||
    job?.publicationDate ||
    job?.date ||
    job?.createdAt;
  const time = Date.parse(raw || "");
  return Number.isFinite(time) ? time : 0;
} // end jobPostedTime

router.get("/explore", async (_req, res) => {
  try {
    const results = await Promise.allSettled(
      DISCOVERY_TRACKS.map((trackName) => discoverRemoteJobs(trackName))
    );

    const errors = [];
    const seen = new Set();
    const jobs = [];

    for (const result of results) {
      if (result.status === "rejected") {
        errors.push(String(result.reason?.message || result.reason));
        continue;
      } // end if rejected

      const { jobs: found = [], errors: sourceErrors = [] } = result.value;
      errors.push(...sourceErrors);

      for (const job of found) {
        const key = String(
          job.url || `${job.title}|${job.company}`
        ).toLowerCase();

        if (seen.has(key)) continue;
        seen.add(key);
        jobs.push(job);
      } // end for jobs
    } // end for results

    jobs.sort((a, b) => jobPostedTime(b) - jobPostedTime(a));

    return res.json({
      jobs: jobs.slice(0, 800),
      total: jobs.length,
      errors: [...new Set(errors)].slice(0, 10),
      updatedAt: refreshedAt(),
      ttlHours: refreshTtlHours()
    });
  } catch (error) {
    console.error("Could not build explore listings:", error);
    return res.status(502).json({ error: "Could not fetch job listings." });
  }
});

router.get("/status", (_req, res) => {
  res.json({ ...getRefreshStatus(), scoring: scoringStatus() });
});

router.get("/remote", async (req, res) => {
  if (!DISCOVERY_TRACKS.includes(req.query.track)) {
    return res
      .status(400)
      .json({ error: "Choose a valid discovery track." });
  }

  const filters = filterParams(req.query);

  if (!filtersValid(filters)) {
    return res.status(400).json({ error: "Choose a valid industry or level." });
  }

  try {
    const { jobs: found, errors, stats } = await discoverRemoteJobs(
      req.query.track
    );
    const jobs = applyJobFilters(found, filters);

    return res.json({
      track: req.query.track,
      jobs: withScores(
        jobs,
        req.query.track,
        parseSkillsQuery(req.query.skills)
      ),
      errors,
      stats,
      updatedAt: refreshedAt(),
      ttlHours: refreshTtlHours()
    });
  } catch (error) {
    console.error("Could not discover remote jobs:", error);
    return res.status(502).json({ error: "Could not fetch job listings." });
  }
});

router.get("/hybrid", async (req, res) => {
  const { track, area } = req.query;
  const mode = typeof req.query.mode === "string" ? req.query.mode : "hybrid";

  if (!DISCOVERY_TRACKS.includes(track)) {
    return res
      .status(400)
      .json({ error: "Choose a valid discovery track." });
  }

  if (!AREAS.includes(area)) {
    return res.status(400).json({ error: "Choose los_angeles or newark." });
  }

  if (mode !== "hybrid" && mode !== "in-person") {
    return res.status(400).json({ error: "Choose hybrid or in-person." });
  }

  const filters = filterParams(req.query);

  if (!filtersValid(filters)) {
    return res.status(400).json({ error: "Choose a valid industry or level." });
  }

  try {
    const { jobs: found, errors, stats } = await discoverHybridJobs(
      track,
      area,
      mode
    );
    const jobs = applyJobFilters(found, filters);

    return res.json({
      track,
      area,
      mode,
      jobs: withScores(jobs, track, parseSkillsQuery(req.query.skills)),
      errors,
      stats,
      updatedAt: refreshedAt(),
      ttlHours: refreshTtlHours()
    });
  } catch (error) {
    console.error("Could not discover hybrid jobs:", error.message);
    return res.status(502).json({ error: "Could not fetch job listings." });
  }
});

router.get("/company-jobs", async (req, res) => {
  const company =
    typeof req.query.company === "string" ? req.query.company.trim() : "";
  const url = typeof req.query.url === "string" ? req.query.url.trim() : "";

  if (!company && !url) {
    return res.status(400).json({ error: "Provide a company or listing URL." });
  } // end if missing

  try {
    return res.json(
      await getCompanyJobs({
        company: company.slice(0, 150),
        url: url.slice(0, 2000)
      })
    );
  } catch (error) {
    console.error("Could not fetch company jobs:", error);
    return res.status(502).json({ error: "Could not fetch company jobs." });
  }
});

router.get("/audio", async (req, res) => {
  const { area, mode = "in-person" } = req.query;

  if (!AREAS.includes(area)) {
    return res.status(400).json({ error: "Choose los_angeles or newark." });
  }

  if (!AUDIO_MODES.includes(mode)) {
    return res
      .status(400)
      .json({ error: "Choose in-person, hybrid, or remote." });
  }

  const filters = filterParams(req.query);

  if (!filtersValid(filters)) {
    return res.status(400).json({ error: "Choose a valid industry or level." });
  }

  try {
    const found = await discoverAudioJobs(area, mode);
    const jobs = applyJobFilters(found, filters);

    if (jobs.length === 0) {
      throw new Error("No audio jobs found.");
    }

    return res.json({
      source:
        mode === "hybrid"
          ? "Jooble"
          : mode === "remote"
            ? "Adzuna + Remotive"
            : "Adzuna",
      area,
      mode,
      attribution: "Open each listing using its source site link.",
      jobs: withScores(jobs, "audio", parseSkillsQuery(req.query.skills)),
      updatedAt: refreshedAt(),
      ttlHours: refreshTtlHours()
    });
  } catch (error) {
    console.error("Audio discovery failed:", error.message);
    return res.status(502).json({ error: "Could not fetch audio jobs." });
  }
});

export default router;
