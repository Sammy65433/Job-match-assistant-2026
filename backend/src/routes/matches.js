import { Router } from "express";
import rateLimit from "express-rate-limit";

import { jobs } from "../../data/jobs.js";
import { enrichJobListing } from "../jobEnrich.js";
import { getBeBeeJobDescription } from "../bebee.js";
import { matchJob } from "../match.js";
import { gradeJobFit } from "../matchGrade.js";
import { requireJobUser } from "../middleware/requireJobUser.js";
import { withScores } from "../scoringEngine.js";
import {
  validCompany,
  validDescription,
  validSkills,
  validTitle,
  validTrack
} from "../validation.js";

const router = Router();

const enrichLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many enrichments. Wait a few minutes and try again."
  }
});

router.get("/jobs", (_req, res) => {
  res.json(jobs);
});

router.post("/matches", (req, res) => {
  if (!validSkills(req.body?.skills)) {
    return res.status(400).json({ error: "Invalid skills." });
  }

  const matches = jobs
    .map((job) => matchJob(job, { skills: req.body.skills }))
    .sort((a, b) => b.score - a.score);

  return res.json({
    matches,
    reviewQueue: matches.filter((job) => job.inReviewQueue)
  });
});

router.post("/matches/custom", requireJobUser, async (req, res) => {
  const { track, skills, title, company, description, requiredSkills } =
    req.body ?? {};

  if (
    !validTrack(track) ||
    !validSkills(skills) ||
    !validSkills(requiredSkills) ||
    !validTitle(title) ||
    !validCompany(company) ||
    !validDescription(description, { required: true })
  ) {
    return res.status(400).json({ error: "Invalid job preview." });
  }

  /* Same engine as /matches/enrich and /matches/rescore: score the listing
   * description against the career track, not the required-skills text —
   * keeps "Preview match" and "Summarize, salary & grade" consistent. */
  const [scored] = withScores(
    [
      {
        id: "custom-preview",
        title: title.trim(),
        description: description.trim().slice(0, 10000)
      }
    ],
    track,
    skills
  );

  const ai = await gradeJobFit({
    track,
    title: title.trim(),
    company: company.trim(),
    description: description.trim().slice(0, 10000),
    skills
  });

  return res.json({
    match: {
      title: title.trim(),
      company: company.trim(),
      score:
        ai?.score ??
        (typeof scored?.matchScore === "number" ? scored.matchScore : null),
      matchedSkills: scored?.matchedSkills || [],
      missingSkills: scored?.missingSkills || [],
      reason: ai?.reason || "",
      aiGraded: Boolean(ai)
    }
  });
});

/* Enriches a pasted listing: Gemini extracts a summary, salary, and clean
 * required skills, then the standard matcher scores it against the user's
 * career-track skills — one call fills and grades the whole form. */
router.post("/matches/enrich", requireJobUser, enrichLimiter, async (req, res) => {
  const { track, skills, title, company, description } = req.body ?? {};

  if (
    !validTrack(track) ||
    !validSkills(skills) ||
    !validTitle(title) ||
    !validCompany(company) ||
    !validDescription(description, { required: true })
  ) {
    return res.status(400).json({ error: "Invalid job preview." });
  }

  try {
    const [enriched, ai] = await Promise.all([
      enrichJobListing({
        title: title.trim(),
        company: company.trim(),
        description: description.trim().slice(0, 15000)
      }),
      gradeJobFit({
        track,
        title: title.trim(),
        company: company.trim(),
        description: description.trim().slice(0, 10000),
        skills
      })
    ]);

    /* Score with the same engine as discovery listings and "Get match score"
     * (synonym/alias-aware, requirement-weighted) — not the naive exact-match
     * preview scorer, which flatters nothing and misses everything. */
    const [scored] = withScores(
      [
        {
          id: "enrich-preview",
          title: title.trim(),
          description: description.trim().slice(0, 10000)
        }
      ],
      track,
      skills
    );

    return res.json({
      summary: enriched.summary,
      salary: enriched.salary,
      requiredSkills: enriched.requiredSkills,
      match: {
        title: title.trim(),
        company: company.trim(),
        score:
          ai?.score ??
          (typeof scored?.matchScore === "number" ? scored.matchScore : null),
        matchedSkills: scored?.matchedSkills || [],
        missingSkills: scored?.missingSkills || [],
        reason: ai?.reason || "",
        aiGraded: Boolean(ai)
      }
    });
  } catch (error) {
    console.error("Could not enrich job listing:", error.message);
    return res
      .status(error.status || 502)
      .json({ error: error.message || "Could not enrich this listing." });
  }
});

/* Re-scores one discovery listing when the user pastes the full description
 * from the source page. Uses the same scoring engine as Find real jobs so the
 * result is consistent with the card's match panel.
 */
router.post("/matches/rescore", requireJobUser, async (req, res) => {
  const { track, skills, title, description, url } = req.body ?? {};

  if (
    !validTrack(track) ||
    !validSkills(skills) ||
    !validTitle(title) ||
    !validDescription(description, { required: true })
  ) {
    return res.status(400).json({ error: "Invalid rescore request." });
  } // end if invalid

  let text = description.trim();

  /* BeBee search cards only carry a ~300-char snippet, too thin for the
   * scorer to detect enough skills. Its detail API has the full posting. */
  if (typeof url === "string" && /(^|\.)bebee\.com\//i.test(url)) {
    try {
      const full = await getBeBeeJobDescription(url);
      if (full.length > text.length) text = full;
    } catch {
      // keep the snippet
    }
  }

  try {
    const [scored] = withScores(
      [
        {
          id: "rescore",
          title: title.trim(),
          description: text.slice(0, 12000)
        }
      ],
      track,
      skills
    );

    const ai = await gradeJobFit({
      track,
      title: title.trim(),
      description: text.slice(0, 10000),
      skills
    });

    return res.json({
      matchScore:
        ai?.score ??
        (typeof scored?.matchScore === "number" ? scored.matchScore : null),
      matchedSkills: scored?.matchedSkills || [],
      missingSkills: scored?.missingSkills || [],
      reason: ai?.reason || "",
      aiGraded: Boolean(ai)
    });
  } catch (error) {
    console.error("Could not rescore job listing:", error.message);
    return res.status(500).json({ error: "Could not grade this listing." });
  }
});

/* Bulk import for rows pasted off a school/career job board. Each row only
 * carries table fields (title, company, pay, location), so descriptions are
 * synthesized from those fields — listings too thin for the scorer return a
 * null matchScore and the UI offers per-row full-description rescoring.
 */
router.post("/board-import", requireJobUser, (req, res) => {
  const { track, skills, rows } = req.body ?? {};

  if (
    !validTrack(track) ||
    !validSkills(skills) ||
    !Array.isArray(rows) ||
    rows.length === 0 ||
    rows.length > 250
  ) {
    return res.status(400).json({ error: "Invalid board import." });
  } // end if invalid

  const jobs = rows.slice(0, 250).map((row, index) => {
    const title = String(row?.title || row?.name || "").trim().slice(0, 150);
    const company = String(row?.company || "").trim().slice(0, 150);
    const description = [
      title,
      company,
      row?.name && row.name !== title ? row.name : "",
      row?.level,
      row?.workplace,
      row?.pay,
      [row?.city, row?.state].filter(Boolean).join(", "),
      row?.deadline ? `Application deadline ${row.deadline}` : ""
    ]
      .filter(Boolean)
      .join(". ")
      .slice(0, 2000);

    return {
      id: `board-import-${Date.now()}-${index}`,
      title,
      company,
      location: [row?.city, row?.state].filter(Boolean).join(", "),
      workplace: row?.workplace || null,
      level: row?.level || null,
      pay: row?.pay || null,
      deadline: row?.deadline || null,
      description,
      source: "school-board",
      url: typeof row?.url === "string" ? row.url.slice(0, 500) : null
    };
  });

  const scored = withScores(jobs, track, skills).sort(
    (a, b) => (b.matchScore ?? -1) - (a.matchScore ?? -1)
  );

  return res.json({
    count: scored.length,
    scored: scored.length,
    jobs: scored.map((job) => ({
      id: job.id,
      title: job.title,
      company: job.company,
      location: job.location,
      workplace: job.workplace,
      level: job.level,
      pay: job.pay,
      deadline: job.deadline,
      matchScore: job.matchScore,
      matchedSkills: job.matchedSkills || [],
      missingSkills: job.missingSkills || []
    }))
  });
});

export default router;
