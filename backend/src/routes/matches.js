import { Router } from "express";

import { jobs } from "../../data/jobs.js";
import { matchJob } from "../match.js";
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

router.post("/matches/custom", requireJobUser, (req, res) => {
  const { skills, title, company, description, requiredSkills } = req.body ?? {};

  if (
    !validSkills(skills) ||
    !validSkills(requiredSkills) ||
    !validTitle(title) ||
    !validCompany(company) ||
    !validDescription(description, { required: true })
  ) {
    return res.status(400).json({ error: "Invalid job preview." });
  }

  return res.json({
    match: matchJob(
      {
        id: "custom-preview",
        title: title.trim(),
        company: company.trim(),
        description: description.trim(),
        requiredSkills: requiredSkills.map((skill) => skill.trim()),
        location: "Not specified",
        remote: false,
        salaryMin: null
      },
      { skills }
    )
  });
});

/* Re-scores one discovery listing when the user pastes the full description
 * from the source page. Uses the same scoring engine as Find real jobs so the
 * result is consistent with the card's match panel.
 */
router.post("/matches/rescore", requireJobUser, (req, res) => {
  const { track, skills, title, description } = req.body ?? {};

  if (
    !validTrack(track) ||
    !validSkills(skills) ||
    !validTitle(title) ||
    !validDescription(description, { required: true })
  ) {
    return res.status(400).json({ error: "Invalid rescore request." });
  } // end if invalid

  const [scored] = withScores(
    [
      {
        id: "rescore",
        title: title.trim(),
        description: description.trim()
      }
    ],
    track,
    skills
  );

  return res.json({
    matchScore:
      typeof scored?.matchScore === "number" ? scored.matchScore : null,
    matchedSkills: scored?.matchedSkills || [],
    missingSkills: scored?.missingSkills || []
  });
});

export default router;
