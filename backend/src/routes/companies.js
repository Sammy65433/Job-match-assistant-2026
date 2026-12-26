import { Router } from "express";
import mongoose from "mongoose";
import rateLimit from "express-rate-limit";

import CompanyProfile from "../models/CompanyProfile.js";
import {
  generateApplicationAnswer,
  generateCompanyRatings,
  generateInterviewAnswers,
  generateInterviewQuestions
} from "../companyAssistant.js";
import { requireJobUser } from "../middleware/requireJobUser.js";

const router = Router();

const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many AI requests. Wait a few minutes and try again." }
});

function clean(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
} // end clean

function sanitizeProfile(profile) {
  const safe = profile && typeof profile === "object" ? profile : {};

  return {
    fullName: clean(safe.fullName, 120),
    email: clean(safe.email, 200),
    phone: clean(safe.phone, 60),
    location: clean(safe.location, 160),
    links: clean(safe.links, 400)
  };
} // end sanitizeProfile

function publicProfile(profile) {
  const value =
    profile && typeof profile.toObject === "function"
      ? profile.toObject()
      : profile ?? {};

  const answers = Array.isArray(value.answers)
    ? value.answers.map((entry) => ({
        _id: entry._id,
        question: entry.question,
        answer: entry.answer,
        createdAt: entry.createdAt
      }))
    : [];

  return {
    _id: value._id,
    company: value.company,
    website: value.website || "",
    notes: value.notes || "",
    jobTitle: value.jobTitle || "",
    jobDescription: value.jobDescription || "",
    answers,
    interview: {
      questions: Array.isArray(value.interview?.questions)
        ? value.interview.questions
        : [],
      answers: Array.isArray(value.interview?.answers)
        ? value.interview.answers.map((entry) => ({
            question: entry.question,
            answer: entry.answer,
            model: entry.model || "",
            createdAt: entry.createdAt
          }))
        : [],
      model: value.interview?.model || "",
      generatedAt: value.interview?.generatedAt || null
    },
    ratings: value.ratings
      ? {
          overall: value.ratings.overall ?? null,
          recommendPercent: value.ratings.recommendPercent ?? null,
          ceoApproval: value.ratings.ceoApproval ?? null,
          categories: value.ratings.categories || {},
          pros: Array.isArray(value.ratings.pros) ? value.ratings.pros : [],
          cons: Array.isArray(value.ratings.cons) ? value.ratings.cons : [],
          summary: value.ratings.summary || "",
          model: value.ratings.model || "",
          generatedAt: value.ratings.generatedAt || null
        }
      : null,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt
  };
} // end publicProfile

function notFound(res) {
  return res.status(404).json({ error: "Company profile not found." });
} // end notFound

function serverError(res, label, error) {
  console.error(`${label}:`, error.message);

  return res.status(error.status || 500).json({
    error:
      error.name === "GeminiError" || (error.status && error.status < 500)
        ? error.message
        : `Could not complete the ${label.toLowerCase()}.`
  });
} // end serverError

function profileFields(body) {
  return {
    company: clean(body?.company, 150),
    website: clean(body?.website, 300),
    notes: clean(body?.notes, 15000),
    jobTitle: clean(body?.jobTitle, 150),
    jobDescription: clean(body?.jobDescription, 15000)
  };
} // end profileFields

async function findOwned(id, ownerId) {
  if (!mongoose.Types.ObjectId.isValid(id)) return null;

  return CompanyProfile.findOne({ _id: id, ownerId });
} // end findOwned

router.use(requireJobUser);

/* Microlink proxy: fetches a company's public website metadata (title,
 * description, screenshot) for interview-prep context. Free tier, no key.
 */
router.get("/preview", async (req, res) => {
  const raw = clean(req.query.url, 500);

  let target;
  try {
    target = new URL(raw);
  } catch {
    return res.status(400).json({ error: "Provide a valid https URL." });
  } // end if bad url

  if (target.protocol !== "https:") {
    return res.status(400).json({ error: "Provide a valid https URL." });
  }

  try {
    const upstream = await fetch(
      `https://api.microlink.io?url=${encodeURIComponent(target.toString())}&screenshot=true&meta=false`,
      { signal: AbortSignal.timeout(15000) }
    );

    if (!upstream.ok) {
      return res.status(502).json({ error: "Could not fetch site preview." });
    }

    const data = await upstream.json();
    const info = data?.data || {};

    return res.json({
      preview: {
        url: info.url || target.toString(),
        title: clean(info.title, 300),
        description: clean(info.description, 1000),
        image: typeof info.image?.url === "string" ? info.image.url : "",
        screenshot:
          typeof info.screenshot?.url === "string" ? info.screenshot.url : ""
      }
    });
  } catch (error) {
    return res.status(502).json({ error: "Could not fetch site preview." });
  }
});

router.get("/", async (req, res) => {
  try {
    const profiles = await CompanyProfile.find({ ownerId: req.jobUser.id })
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean();

    return res.json({ profiles: profiles.map(publicProfile) });
  } catch (error) {
    return serverError(res, "Company list failed", error);
  } // end try/catch
});

router.get("/:id", async (req, res) => {
  try {
    const profile = await findOwned(req.params.id, req.jobUser.id);

    if (!profile) return notFound(res);

    return res.json({ profile: publicProfile(profile) });
  } catch (error) {
    return serverError(res, "Company lookup failed", error);
  } // end try/catch
});

router.post("/", async (req, res) => {
  const fields = profileFields(req.body ?? {});

  if (!fields.company) {
    return res.status(400).json({ error: "Enter a company name." });
  } // end if missing company

  try {
    const profile = await CompanyProfile.create({
      ownerId: req.jobUser.id,
      ...fields
    });

    return res.status(201).json({ profile: publicProfile(profile) });
  } catch (error) {
    return serverError(res, "Company save failed", error);
  } // end try/catch
});

router.patch("/:id", async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return notFound(res);

  const fields = profileFields(req.body ?? {});

  if (!fields.company) {
    return res.status(400).json({ error: "Enter a company name." });
  } // end if missing company

  try {
    const profile = await CompanyProfile.findOneAndUpdate(
      { _id: req.params.id, ownerId: req.jobUser.id },
      fields,
      { returnDocument: "after", runValidators: true }
    ).lean();

    if (!profile) return notFound(res);

    return res.json({ profile: publicProfile(profile) });
  } catch (error) {
    return serverError(res, "Company update failed", error);
  } // end try/catch
});

router.delete("/:id", async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return notFound(res);

  try {
    const profile = await CompanyProfile.findOneAndDelete({
      _id: req.params.id,
      ownerId: req.jobUser.id
    });

    if (!profile) return notFound(res);

    return res.json({ ok: true });
  } catch (error) {
    return serverError(res, "Company delete failed", error);
  } // end try/catch
});

router.post("/:id/answers", aiLimiter, async (req, res) => {
  const question = clean(req.body?.question, 2000);

  if (!question) {
    return res.status(400).json({ error: "Enter the application question." });
  } // end if missing question

  try {
    const profile = await findOwned(req.params.id, req.jobUser.id);

    if (!profile) return notFound(res);

    const { answer, model } = await generateApplicationAnswer({
      ...profileFields(profile),
      question,
      resumeText: clean(req.body?.resumeText, 20000),
      profile: sanitizeProfile(req.body?.profile)
    });

    profile.answers.push({ question, answer, model });
    await profile.save();

    return res.status(201).json({
      answer: publicProfile(profile).answers.at(-1)
    });
  } catch (error) {
    return serverError(res, "Answer generation failed", error);
  } // end try/catch
});

router.delete("/:id/answers/:answerId", async (req, res) => {
  try {
    const profile = await findOwned(req.params.id, req.jobUser.id);

    if (!profile) return notFound(res);

    const answer = profile.answers.id(req.params.answerId);

    if (!answer) {
      return res.status(404).json({ error: "Saved answer not found." });
    } // end if missing answer

    profile.answers.pull(answer._id);
    await profile.save();

    return res.json({ ok: true });
  } catch (error) {
    return serverError(res, "Answer delete failed", error);
  } // end try/catch
});

router.post("/:id/interview-questions", aiLimiter, async (req, res) => {
  try {
    const profile = await findOwned(req.params.id, req.jobUser.id);

    if (!profile) return notFound(res);

    const { questions, model } = await generateInterviewQuestions({
      ...profileFields(profile),
      resumeText: clean(req.body?.resumeText, 20000),
      profile: sanitizeProfile(req.body?.profile)
    });

    profile.interview = {
      questions,
      model,
      generatedAt: new Date()
    };
    await profile.save();

    return res.status(201).json({
      interview: publicProfile(profile).interview
    });
  } catch (error) {
    return serverError(res, "Interview question generation failed", error);
  } // end try/catch
});

router.post("/:id/interview-answers", aiLimiter, async (req, res) => {
  try {
    const profile = await findOwned(req.params.id, req.jobUser.id);

    if (!profile) return notFound(res);

    const questions = Array.isArray(profile.interview?.questions)
      ? profile.interview.questions
      : [];

    if (!questions.length) {
      return res.status(400).json({ error: "Generate interview questions first." });
    } // end if no questions

    const { answers, model } = await generateInterviewAnswers({
      ...profileFields(profile),
      questions,
      resumeText: clean(req.body?.resumeText, 20000),
      profile: sanitizeProfile(req.body?.profile)
    });

    profile.interview.answers = questions.map((question, index) => ({
      question,
      answer: answers[index],
      model
    }));
    await profile.save();

    return res.status(201).json({
      interview: publicProfile(profile).interview
    });
  } catch (error) {
    return serverError(res, "Interview answer generation failed", error);
  } // end try/catch
});

router.post("/:id/ratings", aiLimiter, async (req, res) => {
  try {
    const profile = await findOwned(req.params.id, req.jobUser.id);

    if (!profile) return notFound(res);

    const { ratings, model } = await generateCompanyRatings(
      profileFields(profile)
    );

    profile.ratings = {
      ...ratings,
      model,
      generatedAt: new Date()
    };
    await profile.save();

    return res.status(201).json({
      ratings: publicProfile(profile).ratings
    });
  } catch (error) {
    return serverError(res, "Ratings estimate failed", error);
  } // end try/catch
});

router.patch("/:id/interview", async (req, res) => {
  const rawQuestions = Array.isArray(req.body?.questions)
    ? req.body.questions
    : String(req.body?.questions || "").split("\n");

  const questions = [
    ...new Set(
      rawQuestions
        .map((item) => clean(item, 2000))
        .filter((item) => item.length >= 8)
    )
  ].slice(0, 20);

  if (!questions.length) {
    return res.status(400).json({ error: "Add at least one interview question." });
  } // end if no questions

  try {
    const profile = await findOwned(req.params.id, req.jobUser.id);

    if (!profile) return notFound(res);

    const previous = Array.isArray(profile.interview?.answers)
      ? profile.interview.answers
      : [];
    const rawAnswers = Array.isArray(req.body?.answers)
      ? req.body.answers
      : [];
    const submitted = new Map();

    rawAnswers.forEach((entry, index) => {
      const question = clean(entry?.question ?? questions[index], 2000);

      if (!question) return;

      submitted.set(question, clean(entry?.answer, 12000));
    }); // end collect edited answers

    const answers = questions
      .map((question) => {
        const saved = previous.find((item) => item.question === question);
        const answer = submitted.has(question)
          ? submitted.get(question)
          : saved?.answer || "";

        if (!answer) return null;

        return {
          question,
          answer,
          model: saved?.model || "",
          createdAt: saved?.createdAt
        };
      })
      .filter(Boolean);

    profile.interview.questions = questions;
    profile.interview.answers = answers;
    await profile.save();

    return res.json({ interview: publicProfile(profile).interview });
  } catch (error) {
    return serverError(res, "Interview Q&A save failed", error);
  } // end try/catch
});

export default router;
