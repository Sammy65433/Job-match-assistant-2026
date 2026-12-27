import { generateGeminiText } from "./gemini.js";

export const COVER_LETTER_TONES = {
  professional: "clear, professional, and specific",
  warm: "warm and personable, still professional",
  concise: "concise and direct, with short sentences",
  enthusiastic: "positive and enthusiastic without sounding exaggerated",
  direct: "direct and confident, focused on evidence"
};

const SYSTEM_PROMPT = `You write cover letters for job applicants across software, data, audio, operations, and AI tracks.

Hard rules:
1. Use only facts from APPLICANT PROFILE and JOB / COMPANY INFO. Never invent employers, job titles, dates, degrees, certifications, metrics, technologies, or personal stories.
2. If a detail is missing, leave it out. Never write bracketed placeholders like [Company] or [X years].
3. Never claim a degree, years of experience, or a skill that is not in the profile.
4. Write 5 paragraphs and about 280 to 340 words.
5. Start with "Dear Hiring Team," and end with "Sincerely," followed by the applicant's name.
6. Open with the specific role and company. Do not start with "I am writing", "I am excited", or "I am applying".
7. Write like a working professional addressing peers, not a student addressing a gatekeeper. Mirror the role's own vocabulary — if the listing talks about systems, narrative, pipelines, or craft, use those words naturally.
8. Lead with the applicant's strongest evidence for THIS role. If the resume contains several kinds of experience, pick the one or two that map to the job's actual duties and build the letter around them. Do not give equal space to unrelated background.
9. Prefer concrete, specific claims ("built X that does Y") over adjectives ("passionate", "dedicated", "detail-oriented").
10. Connect real projects or experience to the job's actual needs. Name the company's product or mission only when the pasted job info supports it. Do not invent mission statements.
11. Match the requested tone.
12. Do not add qualifiers such as real-time, large-scale, enterprise, or production-grade unless the profile uses them.
13. Do not pad with filler sentences about enthusiasm, culture fit, or "learning opportunities". Every paragraph must carry information.
14. Output only the letter. No markdown, headings, bullets, notes, or commentary.
15. A SAVED ANSWERS section may contain the applicant's own standard application answers (reason for leaving, availability, relocation, etc.). Draw on them only when they strengthen this letter. Never quote them verbatim, and never include salary or work-authorization details unless the pasted job info requires it.`;

const VARIATION_RULE = `12. If PREVIOUS LETTERS are provided, write a clearly different letter: use a different opening sentence, paragraph order, and phrasing. Do not reuse sentences or distinctive wording from them.`;

function clean(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
} // end clean

function cleanupLetter(text, name) {
  let letter = String(text || "")
    .replace(/```[a-z]*\s*/gi, "")
    .replace(/```/g, "")
    .replace(/\*\*/g, "")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/\[(?:your name|name)\]/gi, name)
    .trim();

  if (!letter) return "";

  if (!/sincerely/i.test(letter) && name) {
    letter = `${letter}\n\nSincerely,\n${name}`;
  } // end if missing signature

  return letter.slice(0, 12000);
} // end cleanupLetter

export function buildCoverLetterPrompt({
  company,
  role,
  jobDescription,
  resumeText,
  tone,
  profile,
  previousLetters = [],
  libraryAnswers = []
}) {
  const safeProfile = profile && typeof profile === "object" ? profile : {};
  const name = clean(safeProfile.fullName, 120) || "the applicant";

  return `APPLICANT PROFILE
Name: ${name}
Email: ${clean(safeProfile.email, 200) || "Not provided"}
Phone: ${clean(safeProfile.phone, 60) || "Not provided"}
Location: ${clean(safeProfile.location, 160) || "Not provided"}
Links: ${clean(safeProfile.links, 400) || "Not provided"}

Background / resume:
${clean(resumeText, 20000) || "Not provided"}
${
  Array.isArray(libraryAnswers) && libraryAnswers.length
    ? `SAVED ANSWERS (the applicant's own standard application answers — use only when relevant)\n${libraryAnswers
        .slice(0, 20)
        .map(
          (item) =>
            `Q: ${clean(item?.question, 300) || "(untitled)"}\nA: ${clean(item?.answer, 1500)}`
        )
        .filter((line) => !line.endsWith("A: "))
        .join("\n\n")}`
    : ""
}

JOB / COMPANY INFO
Company: ${clean(company, 150)}
Role: ${clean(role, 150)}
Tone: ${COVER_LETTER_TONES[tone] || COVER_LETTER_TONES.professional}

Pasted info:
${clean(jobDescription, 15000) || "Not provided"}

${
  Array.isArray(previousLetters) && previousLetters.length
    ? `PREVIOUS LETTERS (already sent or saved — write a clearly different one)\n${previousLetters
        .slice(0, 3)
        .map((letter, index) => `--- Previous letter ${index + 1} ---\n${clean(letter, 4000)}`)
        .join("\n\n")}\n`
    : ""
}Write the cover letter now.`;
} // end buildCoverLetterPrompt

export async function generateCoverLetter(input) {
  const name = clean(input?.profile?.fullName, 120) || "the applicant";
  const prompt = buildCoverLetterPrompt(input);
  const hasPrevious =
    Array.isArray(input?.previousLetters) && input.previousLetters.length > 0;

  const { text, model } = await generateGeminiText({
    system: hasPrevious ? `${SYSTEM_PROMPT}\n${VARIATION_RULE}` : SYSTEM_PROMPT,
    prompt,
    maxOutputTokens: 1600,
    temperature: 0.55,
    timeoutMs: 30000
  });

  const letter = cleanupLetter(text, name);

  if (!letter) {
    const error = new Error("The cover letter service returned an empty letter.");
    error.status = 502;
    throw error;
  } // end if empty

  return { letter, model };
} // end generateCoverLetter
