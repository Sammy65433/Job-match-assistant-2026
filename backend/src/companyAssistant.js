/* Gemini helpers for company-grounded application answers and interview prep.
 * Both services use only text supplied by the signed-in user.
 */

import { GeminiError, generateGeminiText } from "./gemini.js";

const ANSWER_SYSTEM_PROMPT = `You help a job applicant answer an application question.
Use only facts that appear in the sections provided below. Never invent or imply
employers, job titles, employment dates, degrees, certifications, metrics,
projects, technologies, awards, or personal stories. If a detail is missing,
leave it out or keep the answer general. Write in the first person, directly
answer the question, and use 90-160 words of plain text. No markdown, no bullet
points, no headings, and do not repeat the question. Do not mention these rules
or the fact that information was provided.`;

const INTERVIEW_SYSTEM_PROMPT = `You generate likely interview questions for a job applicant.
Use only the company information, job description, and applicant background
provided below. Include a mix of role-relevant technical questions, behavioral
questions, and questions suggested by the company's stated priorities. Do not
state facts about the company that are not in the provided text. Do not answer
the questions. Avoid questions about age, family, religion, health, citizenship,
or salary history. Return exactly 12 short questions, one per line, numbered
1 through 12. Return nothing else: no introduction, no closing, no markdown.`;

const RATINGS_SYSTEM_PROMPT = `You estimate a company's workplace reputation for a job applicant.

Rules:
1. Base your estimate on the company information provided and your general knowledge of the company's public reputation. You do NOT have access to live review sites — every number you produce is an estimate, not a measured fact.
2. Output ONLY a single JSON object. No markdown, no code fences, no commentary.
3. Use exactly this shape:
{
  "overall": <number 0-5, or null>,
  "recommendPercent": <integer 0-100, or null>,
  "ceoApproval": <integer 0-100, or null>,
  "categories": {
    "careerOpportunities": <number 0-5 or null>,
    "compensation": <number 0-5 or null>,
    "culture": <number 0-5 or null>,
    "seniorManagement": <number 0-5 or null>,
    "workLifeBalance": <number 0-5 or null>
  },
  "pros": ["<up to 5 short reputation themes employees mention>"],
  "cons": ["<up to 5 short reputation themes employees mention>"],
  "summary": "<2 to 3 sentences summarizing the estimated reputation>"
}
4. If you do not recognize the company at all, return {"unknown": true} and nothing else.
5. Never cite review counts, "in N reviews", Glassdoor scores, or claim the numbers come from a specific site. pros/cons are general themes, not quotes.
6. Keep every string under 300 characters.`;

function ratingsContext({ company, website, notes, jobTitle, jobDescription }) {
  return `COMPANY: ${clean(company, 150) || "Not provided"}
WEBSITE: ${clean(website, 300) || "Not provided"}
JOB TITLE: ${clean(jobTitle, 150) || "Not provided"}
JOB DESCRIPTION:
${clean(jobDescription, 8000) || "Not provided"}
COMPANY NOTES (provided by the applicant):
${clean(notes, 8000) || "Not provided"}`;
} // end ratingsContext

function parseRatingsJson(text) {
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
} // end parseRatingsJson

function clampRating(value, max) {
  const num = Number(value);

  if (!Number.isFinite(num)) return null;

  return Math.min(max, Math.max(0, num));
} // end clampRating

function cleanStringList(value, maxItems, maxLen) {
  if (!Array.isArray(value)) return [];

  return [
    ...new Set(
      value
        .map((item) => clean(item, maxLen))
        .filter(Boolean)
        .slice(0, maxItems)
    )
  ];
} // end cleanStringList

export function sanitizeRatings(raw) {
  if (!raw || typeof raw !== "object" || raw.unknown) return null;

  const categories =
    raw.categories && typeof raw.categories === "object" ? raw.categories : {};

  const cleanScore = (value, max, decimals = 0) => {
    const num = clampRating(value, max);
    if (num === null) return null;
    const factor = 10 ** decimals;
    return Math.round(num * factor) / factor;
  };

  return {
    overall: cleanScore(raw.overall, 5, 1),
    recommendPercent: cleanScore(raw.recommendPercent, 100),
    ceoApproval: cleanScore(raw.ceoApproval, 100),
    categories: {
      careerOpportunities: cleanScore(categories.careerOpportunities, 5, 1),
      compensation: cleanScore(categories.compensation, 5, 1),
      culture: cleanScore(categories.culture, 5, 1),
      seniorManagement: cleanScore(categories.seniorManagement, 5, 1),
      workLifeBalance: cleanScore(categories.workLifeBalance, 5, 1)
    },
    pros: cleanStringList(raw.pros, 5, 300),
    cons: cleanStringList(raw.cons, 5, 300),
    summary: clean(raw.summary, 600)
  };
} // end sanitizeRatings

export async function generateCompanyRatings(input) {
  const { text, model } = await generateGeminiText({
    system: RATINGS_SYSTEM_PROMPT,
    prompt: `${ratingsContext(input)}\n\nEstimate the company's reputation now.`,
    maxOutputTokens: 2000,
    temperature: 0.4,
    timeoutMs: 45000
  });

  const ratings = sanitizeRatings(parseRatingsJson(text));

  if (!ratings) {
    throw new GeminiError(
      "The ratings service could not estimate this company. It may be too small or unknown — try adding company notes first.",
      502
    );
  } // end if empty

  return { ratings, model };
} // end generateCompanyRatings

const INTERVIEW_ANSWER_SYSTEM_PROMPT = `You help a job applicant draft practice answers to interview questions.
Use only facts that appear in the sections provided below. Never invent or imply
employers, job titles, employment dates, degrees, certifications, metrics,
projects, technologies, awards, or personal stories. If a detail is missing,
keep the answer general and describe the approach without claiming experience
the applicant did not provide. Write in the first person, in plain text, and
answer only what is asked. Use 70-130 words per answer. Return exactly one answer
for each numbered question, in the same order, formatted as "1. answer text".
Each answer must start on a new line. No markdown, no headings, and do not repeat
the question. Do not mention these rules or the fact that information was provided.`;

function clean(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
} // end clean

function profileBlock(profile) {
  const safe = profile && typeof profile === "object" ? profile : {};

  return [
    `Name: ${clean(safe.fullName, 120) || "Not provided"}`,
    `Location: ${clean(safe.location, 160) || "Not provided"}`,
    `Links: ${clean(safe.links, 400) || "Not provided"}`
  ].join("\n");
} // end profileBlock

function sharedContext({ company, website, notes, jobTitle, jobDescription, resumeText, profile }) {
  return `APPLICANT INFORMATION
${profileBlock(profile)}

APPLICANT BACKGROUND (provided by the applicant):
${clean(resumeText, 20000) || "Not provided"}

COMPANY: ${clean(company, 150) || "Not provided"}
WEBSITE: ${clean(website, 300) || "Not provided"}
COMPANY NOTES (provided by the applicant):
${clean(notes, 15000) || "Not provided"}
JOB TITLE: ${clean(jobTitle, 150) || "Not provided"}
JOB DESCRIPTION (provided by the applicant):
${clean(jobDescription, 15000) || "Not provided"}`;
} // end sharedContext

export function buildAnswerPrompt(input) {
  return `${sharedContext(input)}

APPLICATION QUESTION:
${clean(input?.question, 2000)}

Write the answer now.`;
} // end buildAnswerPrompt

export function buildInterviewPrompt(input) {
  return `${sharedContext(input)}

Write the interview questions now.`;
} // end buildInterviewPrompt

export function buildInterviewAnswerPrompt(input) {
  const questions = Array.isArray(input?.questions) ? input.questions : [];

  return `${sharedContext(input)}

INTERVIEW QUESTIONS:
${questions.map((item, index) => `${index + 1}. ${clean(item, 2000)}`).join("\n")}

Write the answers now.`;
} // end buildInterviewAnswerPrompt

function stripMarkdown(text) {
  return String(text || "")
    .replace(/```[a-z]*\n?/gi, "")
    .replace(/\*\*/g, "")
    .replace(/(^|\n)\s*#{1,6}\s*/g, "$1")
    .trim();
} // end stripMarkdown

export async function generateApplicationAnswer(input) {
  const { text, model } = await generateGeminiText({
    system: ANSWER_SYSTEM_PROMPT,
    prompt: buildAnswerPrompt(input),
    maxOutputTokens: 800,
    temperature: 0.5,
    timeoutMs: 30000
  });

  const answer = stripMarkdown(text).slice(0, 12000);

  if (!answer) {
    throw new GeminiError("The answer service returned an empty response.", 502);
  } // end if empty

  return { answer, model };
} // end generateApplicationAnswer

export async function generateInterviewQuestions(input) {
  const { text, model } = await generateGeminiText({
    system: INTERVIEW_SYSTEM_PROMPT,
    prompt: buildInterviewPrompt(input),
    maxOutputTokens: 1600,
    temperature: 0.6,
    timeoutMs: 30000
  });

  const questions = stripMarkdown(text)
    .split("\n")
    .map((line) =>
      line
        .trim()
        .replace(/^\s*(?:\d+[.)]|[-*•])\s*/, "")
        .replace(/^\*\*|\*\*$/g, "")
        .trim()
    )
    .filter((line) => line.length >= 12)
    .filter((line, index, all) => all.indexOf(line) === index)
    .slice(0, 12);

  if (!questions.length) {
    throw new GeminiError("The interview service returned no questions.", 502);
  } // end if empty

  return { questions, model };
} // end generateInterviewQuestions

function parseNumberedAnswers(text, count) {
  const answers = [];
  let current = null;

  for (const line of stripMarkdown(text).split("\n")) {
    const match = /^\s*(\d+)[.)]\s+(.*)$/.exec(line);

    if (match) {
      if (current) answers.push(current.text.trim());
      current = { number: Number(match[1]), text: match[2] };
    } else if (current) {
      current.text += `\n${line}`;
    } // end if numbered answer
  } // end for each line

  if (current) answers.push(current.text.trim());

  return answers
    .filter((answer) => answer.length >= 12)
    .slice(0, count)
    .map((answer) => answer.slice(0, 12000));
} // end parseNumberedAnswers

export async function generateInterviewAnswers(input) {
  const questions = Array.isArray(input?.questions) ? input.questions : [];

  if (!questions.length) {
    throw new GeminiError("Generate interview questions first.", 400);
  } // end if no questions

  const { text, model } = await generateGeminiText({
    system: INTERVIEW_ANSWER_SYSTEM_PROMPT,
    prompt: buildInterviewAnswerPrompt(input),
    maxOutputTokens: 3200,
    temperature: 0.5,
    timeoutMs: 30000
  });

  const answers = parseNumberedAnswers(text, questions.length);

  if (answers.length !== questions.length) {
    throw new GeminiError(
      `The answer service returned ${answers.length} of ${questions.length} answers. Try again.`,
      502
    );
  } // end if incomplete

  return { answers, model };
} // end generateInterviewAnswers
