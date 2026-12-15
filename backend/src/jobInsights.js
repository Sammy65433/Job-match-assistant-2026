import { generateGeminiText } from "./gemini.js";
import { detectExperienceRequired } from "./skills.js";

const MAX_LISTING = 15000;
const MAX_RESUME = 8000;
const MAX_QA = 5;

const SYSTEM_PROMPT = `You are a job-market analyst helping early-career software, data, and AI candidates understand individual job postings.

Rules:
1. Base every judgment only on the listing text provided. Do not invent employer details, requirements, or benefits.
2. Output ONLY a single JSON object. No markdown, no code fences, no commentary.
3. Use exactly this shape:
{
  "roleDna": {
    "complexity": <integer 1-5>,
    "pace": <integer 1-5>,
    "autonomy": <integer 1-5>,
    "collaboration": <integer 1-5>,
    "insight": "<2 to 3 sentences explaining the overall shape of the role>"
  },
  "salary": {
    "disclosed": "<pay range copied from the listing, or empty string>",
    "estimatedMedian": <number or null>,
    "currency": "<USD, CAD, EUR, GBP, INR, or empty>",
    "period": "<yearly, monthly, hourly, or empty>",
    "marketLow": <number or null>,
    "marketHigh": <number or null>,
    "insight": "<2 to 3 sentences comparing disclosed pay with a rough market estimate; say plainly when no pay is disclosed>"
  },
  "coreSkills": ["<up to 12 skills most closely associated with this role>"],
  "interview": [
    {"question": "<likely interview question>", "answer": "<3 to 6 sentence practice answer>"}
  ]
}
4. roleDna scores: complexity 1=simple/repetitive 5=deep systems; pace 1=relaxed 5=high-pressure; autonomy 1=heavily guided 5=full ownership; collaboration 1=independent 5=cross-functional.
5. salary: estimatedMedian/marketLow/marketHigh are rough annualized market estimates in the stated currency for a comparable role in the stated location. Use null when you cannot estimate responsibly. Never present estimates as fact.
6. coreSkills: the skills a strong candidate for THIS listing would most need, drawn from the listing.
7. interview: exactly 5 likely questions with strong generic practice answers. Answers must be adaptable samples — never claim the applicant has specific employers, projects, or credentials.
8. Keep every string under 600 characters.`;

function clean(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
} // end clean

function clampScore(value) {
  const num = Number(value);

  if (!Number.isFinite(num)) return null;

  return Math.min(5, Math.max(1, Math.round(num)));
} // end clampScore

function cleanAmount(value) {
  const num = Number(value);

  if (!Number.isFinite(num) || num <= 0 || num > 10000000) return null;

  return Math.round(num);
} // end cleanAmount

function parseJson(text) {
  const cleaned = String(text || "")
    .replace(/```(?:json)?/gi, "")
    .trim();

  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");

  if (start === -1 || end <= start) {
    throw new Error("The AI returned an unreadable response.");
  }

  return JSON.parse(cleaned.slice(start, end + 1));
} // end parseJson

export function sanitizeInsights(raw) {
  const dna = raw?.roleDna && typeof raw.roleDna === "object" ? raw.roleDna : {};
  const salary = raw?.salary && typeof raw.salary === "object" ? raw.salary : {};

  const period = ["yearly", "monthly", "hourly"].includes(salary.period)
    ? salary.period
    : "";

  const currency = clean(salary.currency, 10).toUpperCase();

  const interview = (Array.isArray(raw?.interview) ? raw.interview : [])
    .map((item) => ({
      question: clean(item?.question, 500),
      answer: clean(item?.answer, 2000)
    }))
    .filter((item) => item.question && item.answer)
    .slice(0, MAX_QA);

  return {
    roleDna: {
      complexity: clampScore(dna.complexity),
      pace: clampScore(dna.pace),
      autonomy: clampScore(dna.autonomy),
      collaboration: clampScore(dna.collaboration),
      insight: clean(dna.insight, 600)
    },
    salary: {
      disclosed: clean(salary.disclosed, 300),
      estimatedMedian: cleanAmount(salary.estimatedMedian),
      currency: /^[A-Z]{3}$/.test(currency) ? currency : "",
      period,
      marketLow: cleanAmount(salary.marketLow),
      marketHigh: cleanAmount(salary.marketHigh),
      insight: clean(salary.insight, 600)
    },
    coreSkills: [
      ...new Set(
        (Array.isArray(raw?.coreSkills) ? raw.coreSkills : [])
          .map((skill) => clean(skill, 80))
          .filter(Boolean)
          .slice(0, 12)
      )
    ],
    interview
  };
} // end sanitizeInsights

export async function generateJobInsights({
  track,
  title,
  company,
  description,
  salary,
  location,
  workMode,
  resumeText
}) {
  const yearsRequired = detectExperienceRequired(description);

  const listingBits = [
    `Career track: ${track}`,
    `Job title: ${title}`,
    `Company: ${company}`,
    location ? `Location: ${location}` : "",
    workMode ? `Work mode: ${workMode}` : "",
    salary ? `Disclosed pay: ${salary}` : "",
    yearsRequired !== null
      ? `Experience requirement mentioned in listing: ~${yearsRequired}+ years`
      : "",
    "",
    "Listing text:",
    description
  ]
    .filter((line) => line !== "")
    .join("\n");

  const resumePart = clean(resumeText, MAX_RESUME)
    ? `\n\nApplicant background (use only to make interview answers slightly more relevant; never claim it as fact):\n${clean(resumeText, MAX_RESUME)}`
    : "";

  const { text, model } = await generateGeminiText({
    system: SYSTEM_PROMPT,
    prompt: `${listingBits}${resumePart}`,
    maxOutputTokens: 4200,
    temperature: 0.5,
    timeoutMs: 60000
  });

  return { insights: sanitizeInsights(parseJson(text)), model };
} // end generateJobInsights
