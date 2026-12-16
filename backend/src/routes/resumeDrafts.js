import { Router } from "express";
import mongoose from "mongoose";
import rateLimit from "express-rate-limit";

import {
  generateTailoredResume,
  RESUME_EMPHASIS_AREAS
} from "../resumeBuilder.js";
import { requireJobUser } from "../middleware/requireJobUser.js";
import ResumeDraft from "../models/ResumeDraft.js";
import { validTrack } from "../validation.js";

const router = Router();

const MAX_COMPANY_LENGTH = 150;
const MAX_ROLE_LENGTH = 150;
const MAX_JOB_LENGTH = 15000;
const MAX_RESUME_LENGTH = 20000;
const MAX_DRAFT_LENGTH = 12000;
const MAX_PROFILE_FIELD = 400;

const generateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many resume requests. Wait a few minutes and try again."
  }
});

function clean(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function sanitizeProfile(profile) {
  if (!profile || typeof profile !== "object") return {};

  return {
    fullName: clean(profile.fullName, 120),
    email: clean(profile.email, 200),
    phone: clean(profile.phone, 60),
    location: clean(profile.location, 160),
    links: clean(profile.links, MAX_PROFILE_FIELD)
  };
}

function publicDraft(draft) {
  return {
    _id: draft._id,
    track: draft.track,
    company: draft.company,
    role: draft.role,
    jobDescription: draft.jobDescription,
    resume: draft.resume,
    emphasis: Array.isArray(draft.emphasis) ? draft.emphasis : [],
    createdAt: draft.createdAt,
    updatedAt: draft.updatedAt
  };
}

router.use(requireJobUser);

router.get("/", async (req, res) => {
  const { track } = req.query;

  if (!validTrack(track)) {
    return res.status(400).json({ error: "Invalid career track." });
  }

  try {
    const drafts = await ResumeDraft.find({
      ownerId: req.jobUser.id,
      track
    })
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean();

    return res.json({ drafts: drafts.map(publicDraft) });
  } catch (error) {
    console.error("Could not load resume drafts:", error.message);
    return res.status(500).json({ error: "Could not load resume drafts." });
  }
});

router.post("/", generateLimiter, async (req, res) => {
  const {
    track,
    company,
    role,
    jobDescription,
    resumeText,
    profile,
    emphasis
  } = req.body ?? {};

  const cleanedCompany = clean(company, MAX_COMPANY_LENGTH);
  const cleanedRole = clean(role, MAX_ROLE_LENGTH);
  const cleanedJob = clean(jobDescription, MAX_JOB_LENGTH);
  const cleanedResume = clean(resumeText, MAX_RESUME_LENGTH);
  const cleanedEmphasis = Array.isArray(emphasis)
    ? emphasis.filter((area) => RESUME_EMPHASIS_AREAS.includes(area))
    : [];

  if (
    !validTrack(track) ||
    !cleanedCompany ||
    !cleanedRole ||
    !cleanedJob ||
    !cleanedResume
  ) {
    return res.status(400).json({
      error:
        "Add the company, role, pasted job info, and your current resume text."
    });
  }

  try {
    const { resume, model } = await generateTailoredResume({
      company: cleanedCompany,
      role: cleanedRole,
      jobDescription: cleanedJob,
      resumeText: cleanedResume,
      profile: sanitizeProfile(profile),
      emphasis: cleanedEmphasis
    });

    const draft = await ResumeDraft.create({
      ownerId: req.jobUser.id,
      track,
      company: cleanedCompany,
      role: cleanedRole,
      jobDescription: cleanedJob,
      resumeText: cleanedResume,
      resume,
      model,
      emphasis: cleanedEmphasis
    });

    return res.status(201).json({ draft: publicDraft(draft) });
  } catch (error) {
    console.error("Resume generation failed:", error.message);
    return res.status(error.status || 500).json({
      error:
        error.name === "GeminiError" || (error.status && error.status < 500)
          ? error.message
          : "Could not generate a tailored resume."
    });
  }
});

router.patch("/:id", async (req, res) => {
  const body = req.body ?? {};
  const updates = {};

  if (body.resume !== undefined) {
    const resume = clean(body.resume, MAX_DRAFT_LENGTH);

    if (!resume) {
      return res.status(400).json({ error: "The resume is empty." });
    }

    updates.resume = resume;
  }

  if (body.company !== undefined) {
    const company = clean(body.company, MAX_COMPANY_LENGTH);

    if (!company) {
      return res.status(400).json({ error: "Company is required." });
    }

    updates.company = company;
  }

  if (body.role !== undefined) {
    const role = clean(body.role, MAX_ROLE_LENGTH);

    if (!role) {
      return res.status(400).json({ error: "Role is required." });
    }

    updates.role = role;
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: "Nothing to update." });
  }

  try {
    const draft = await ResumeDraft.findOneAndUpdate(
      { _id: req.params.id, ownerId: req.jobUser.id },
      updates,
      { new: true, returnDocument: "after" }
    ).lean();

    if (!draft) {
      return res.status(404).json({ error: "Resume draft not found." });
    }

    return res.json({ draft: publicDraft(draft) });
  } catch (error) {
    if (error instanceof mongoose.Error.CastError) {
      return res.status(404).json({ error: "Resume draft not found." });
    }

    console.error("Could not update resume draft:", error.message);
    return res.status(500).json({ error: "Could not update resume draft." });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const draft = await ResumeDraft.findOneAndDelete({
      _id: req.params.id,
      ownerId: req.jobUser.id
    });

    if (!draft) {
      return res.status(404).json({ error: "Resume draft not found." });
    }

    return res.json({ deleted: true });
  } catch (error) {
    if (error instanceof mongoose.Error.CastError) {
      return res.status(404).json({ error: "Resume draft not found." });
    }

    console.error("Could not delete resume draft:", error.message);
    return res.status(500).json({ error: "Could not delete resume draft." });
  }
});

export default router;
