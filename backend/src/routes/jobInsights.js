import { Router } from "express";
import rateLimit from "express-rate-limit";

import { generateJobInsights } from "../jobInsights.js";
import { requireJobUser } from "../middleware/requireJobUser.js";
import { validTrack } from "../validation.js";

const router = Router();

const MAX_TITLE_LENGTH = 150;
const MAX_COMPANY_LENGTH = 150;
const MAX_DESCRIPTION_LENGTH = 15000;
const MAX_RESUME_LENGTH = 8000;
const MAX_PAY_LENGTH = 300;
const MAX_LOCATION_LENGTH = 300;

const insightsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many insight requests. Wait a few minutes and try again."
  }
});

function clean(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
} // end clean

router.use(requireJobUser);

router.post("/", insightsLimiter, async (req, res) => {
  const {
    track,
    title,
    company,
    description,
    salary,
    location,
    workMode,
    resumeText
  } = req.body ?? {};

  const cleanedTitle = clean(title, MAX_TITLE_LENGTH);
  const cleanedCompany = clean(company, MAX_COMPANY_LENGTH);
  const cleanedDescription = clean(description, MAX_DESCRIPTION_LENGTH);

  if (
    !validTrack(track) ||
    !cleanedTitle ||
    !cleanedCompany ||
    cleanedDescription.length < 40
  ) {
    return res.status(400).json({
      error: "Add the job title, company, and a fuller job description."
    });
  } // end if invalid

  try {
    const { insights, model } = await generateJobInsights({
      track,
      title: cleanedTitle,
      company: cleanedCompany,
      description: cleanedDescription,
      salary: clean(salary, MAX_PAY_LENGTH),
      location: clean(location, MAX_LOCATION_LENGTH),
      workMode: clean(workMode, 40),
      resumeText: clean(resumeText, MAX_RESUME_LENGTH)
    });

    return res.json({ insights, model });
  } catch (error) {
    console.error("Job insights failed:", error.message);
    return res.status(error.status || 500).json({
      error:
        error.name === "GeminiError" || (error.status && error.status < 500)
          ? error.message
          : "Could not generate job insights."
    });
  } // end try/catch
});

export default router;
