import { generateGeminiText } from "./gemini.js";

const MAX_DESCRIPTION = 10000;
const MAX_SKILLS = 60;

const SYSTEM_PROMPT = `You grade how well a job listing fits an early-career candidate's track and skills.

Rules:
1. Rate fit on a 0-10 scale: 9-10 exceptional, 7-8 strong, 5-6 plausible stretch, 3-4 weak, 0-2 poor.
2. Weigh the listing's required skills, seniority, and actual day-to-day work against the candidate's track. Keyword overlap alone is not enough — a role can mention your skills but do different work.
3. Penalize listings that require years of experience or seniority the candidate (early-career) likely lacks.
4. Be calibrated: most listings land between 4 and 8. Do not inflate scores.
5. Use only the provided track, skills, and listing text. Do not invent requirements.
6. Output ONLY a JSON object, no markdown: {"score": <number>, "reason": "<one sentence>"}`;

function parseScore(text) {
  const match = String(text || "").match(/\{[\s\S]*\}/);
  if (!match) return null;

  try {
    const parsed = JSON.parse(match[0]);
    const score = Number(parsed?.score);
    const reason = typeof parsed?.reason === "string" ? parsed.reason.trim().slice(0, 300) : "";

    if (!Number.isFinite(score)) return null;
    return { score: Math.max(0, Math.min(10, Math.round(score * 10) / 10)), reason };
  } catch {
    return null;
  }
} // end parseScore

/* Returns { score, reason } or null on any failure — callers fall back to
 * the deterministic scorer so a provider outage never breaks grading. */
export async function gradeJobFit({ track, title, company, description, skills }) {
  const skillList = Array.isArray(skills) ? skills.filter(Boolean).slice(0, MAX_SKILLS) : [];
  const listing = String(description || "").slice(0, MAX_DESCRIPTION);

  if (!listing.trim() || !skillList.length) return null;

  const prompt = [
    `Career track: ${track}`,
    `Candidate skills: ${skillList.join(", ")}`,
    company ? `Company: ${company}` : "",
    `Job title: ${title || "Unknown"}`,
    "",
    "Listing text:",
    listing
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const text = await generateGeminiText({
      system: SYSTEM_PROMPT,
      prompt,
      temperature: 0.2,
      maxOutputTokens: 300,
      timeoutMs: 25000
    });

    return parseScore(text);
  } catch {
    return null;
  }
} // end gradeJobFit
