import { generateGeminiText } from "./gemini.js";

const MAX_LISTING = 15000;
const MAX_RESUME = 20000;
const MAX_SKILLS = 100;
const MAX_SKILL_LENGTH = 100;

const SYSTEM_PROMPT = `You explain job-fit results to early-career software, data, and AI job seekers.

Rules:
1. Use only the applicant material, the listing text, and the fit data provided. Do not invent skills, employers, degrees, certifications, or experience.
2. Never claim the applicant has a skill unless it appears in the applicant skills list or resume text.
3. Never guarantee an interview, offer, or hiring outcome.
4. Explain the fit score in plain language: what raised it and what lowered it. The score blends two keyword-overlap estimates: 65% weight on skills found in the listing's requirements section and 35% on skills mentioned anywhere in the listing. It is not a qualification verdict.
5. If the listing text is short or has no clear requirements, say the score is unreliable.
6. For each gap, suggest an honest next step: a small project, coursework, or an adjacent skill the applicant already has. Never suggest exaggerating or hiding a gap.
7. Output plain text only. No markdown bold, headings, code blocks, or tables.
8. Use exactly this shape:
Why this score: <2 to 4 sentences>
Strengths:
- <item>
- <item>
Gaps:
- <item>
- <item>
Next step: <1 to 2 sentences>
9. Keep the whole answer under 260 words. If there are no clear gaps, say so under Gaps.`;

function clean(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
} // end clean

function cleanList(value) {
  if (!Array.isArray(value)) return [];

  return [
    ...new Set(
      value
        .map((item) => clean(item, MAX_SKILL_LENGTH))
        .filter(Boolean)
        .slice(0, MAX_SKILLS)
    )
  ];
} // end cleanList

function formatScore(value) {
  return typeof value === "number" && Number.isFinite(value)
    ? `${value.toFixed(1)} / 10`
    : "Not calculated";
} // end formatScore

export function buildFitPrompt({
  track,
  title,
  company,
  description,
  resumeText,
  skills,
  matchScore,
  matchedSkills,
  missingSkills,
  requiredMatched,
  requiredTotal,
  preferredMatched,
  preferredTotal,
  industries,
  level,
  workMode
}) {
  const applicantSkills = cleanList(skills);
  const matched = cleanList(matchedSkills);
  const missing = cleanList(missingSkills);
  const industryList = cleanList(industries);

  const requirementLine =
    typeof requiredTotal === "number" && requiredTotal > 0
      ? `REQUIRED SKILLS: ${requiredMatched ?? "?"} of ${requiredTotal} detected requirement skills are in the applicant profile.` +
        (typeof preferredTotal === "number" && preferredTotal > 0
          ? ` PREFERRED / NICE-TO-HAVE SKILLS: ${preferredMatched ?? "?"} of ${preferredTotal} matched.`
          : "")
      : "REQUIRED SKILLS: no requirement skills were isolated, so the score relies on overall mentions.";

  const contextLine = [
    industryList.length ? `INDUSTRY: ${industryList.join(", ")}` : "",
    level ? `LEVEL: ${clean(level, 40)}` : "",
    workMode ? `WORK MODE: ${clean(workMode, 40)}` : ""
  ]
    .filter(Boolean)
    .join(" · ");

  return `TRACK: ${clean(track, 40) || "Not provided"}
ROLE: ${clean(title, 200)}
COMPANY: ${clean(company, 150) || "Not provided"}
${contextLine ? `${contextLine}\n` : ""}FIT SCORE: ${formatScore(matchScore)}
The score blends required-section overlap (65%) and overall skill mentions (35%). It is not a verified qualification score.
${requirementLine}

MATCHED SKILLS (in the listing and the applicant profile):
${matched.join(", ") || "None provided"}

MISSING SKILLS (mentioned in the listing, not in the applicant profile):
${missing.join(", ") || "None provided"}

APPLICANT SKILLS:
${applicantSkills.join(", ") || "Not provided"}

APPLICANT RESUME / BACKGROUND:
${clean(resumeText, MAX_RESUME) || "Not provided"}

LISTING TEXT:
${clean(description, MAX_LISTING) || "Not provided"}

Explain this fit now.`;
} // end buildFitPrompt

export async function generateFitExplanation(input) {
  const prompt = buildFitPrompt({
    ...input,
    requiredMatched:
      typeof input?.requiredMatched === "number" ? input.requiredMatched : null,
    requiredTotal:
      typeof input?.requiredTotal === "number" ? input.requiredTotal : null,
    preferredMatched:
      typeof input?.preferredMatched === "number"
        ? input.preferredMatched
        : null,
    preferredTotal:
      typeof input?.preferredTotal === "number" ? input.preferredTotal : null
  });

  const { text, model } = await generateGeminiText({
    system: SYSTEM_PROMPT,
    prompt,
    maxOutputTokens: 900,
    temperature: 0.4,
    timeoutMs: 30000
  });

  return {
    explanation: text
      .replace(/\*\*/g, "")
      .replace(/^#{1,6}\s*/gm, "")
      .trim()
      .slice(0, 6000),
    model
  };
} // end generateFitExplanation
