import { generateGeminiText } from "./gemini.js";

const MAX_TITLE = 150;
const MAX_COMPANY = 150;
const MAX_DESCRIPTION = 15000;
const MAX_SUMMARY = 700;
const MAX_SALARY = 300;
const MAX_SKILLS = 30;
const MAX_SKILL_LENGTH = 100;

const SYSTEM_PROMPT = `You extract structured data from job listings for a job-search assistant.

Output ONLY a single JSON object — no markdown, no commentary — with exactly these keys:
{
  "summary": "<2-3 sentence plain-text summary of the role: what the job is, the team, and the core work>",
  "salary": "<pay range exactly as written in the listing, e.g. "$120,000 - $175,500 USD"; empty string if no pay is mentioned>",
  "requiredSkills": ["<5-15 concise skill keywords the listing actually requires, each under 8 words>"]
}

Rules:
1. requiredSkills must be short keywords or short phrases ("Python", "REST API design", "async job queues") — never full sentences or bullet text.
2. Prefer must-have requirements over nice-to-haves; include both only if the listing clearly separates them.
3. Do not invent skills, salary, or details that are not in the listing.
4. If no salary is stated, use an empty string — never guess or estimate pay.
5. Keep the summary factual and under 60 words.`;

function clean(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
} // end clean

function cleanSkillList(value) {
  if (!Array.isArray(value)) return [];

  return [
    ...new Set(
      value
        .map((item) => clean(item, MAX_SKILL_LENGTH))
        .filter(Boolean)
        .slice(0, MAX_SKILLS)
    )
  ];
} // end cleanSkillList

function parseJson(text) {
  const cleaned = String(text || "")
    .replace(/```(?:json)?/gi, "")
    .trim();

  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");

  if (start === -1 || end <= start) return null;

  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
} // end parseJson

export async function enrichJobListing({ title, company, description }) {
  const prompt = `TITLE: ${clean(title, MAX_TITLE)}
COMPANY: ${clean(company, MAX_COMPANY) || "Not provided"}

LISTING TEXT:
${clean(description, MAX_DESCRIPTION)}`;

  const { text, model } = await generateGeminiText({
    system: SYSTEM_PROMPT,
    prompt,
    maxOutputTokens: 1200,
    temperature: 0.3,
    timeoutMs: 30000
  });

  const parsed = parseJson(text);

  if (!parsed || typeof parsed !== "object") {
    throw new Error("The AI service returned an unreadable result.");
  }

  return {
    summary: clean(parsed.summary, MAX_SUMMARY),
    salary: clean(parsed.salary, MAX_SALARY),
    requiredSkills: cleanSkillList(parsed.requiredSkills),
    model
  };
} // end enrichJobListing
