import { generateGeminiText } from "./gemini.js";

const SYSTEM_PROMPT = `You write tailored resumes for job applicants across software, data, audio, operations, and AI tracks.

Hard rules:
1. Use only facts from APPLICANT PROFILE and JOB / COMPANY INFO. Never invent employers, job titles, dates, degrees, certifications, metrics, technologies, or personal stories.
2. If a detail is missing, leave it out. Never write bracketed placeholders like [Company] or [X years].
3. Never claim a degree, years of experience, or a skill that is not in the profile.
4. Mirror the role's own vocabulary — if the listing talks about systems, narrative, pipelines, client servicing, or craft, use those words naturally.
5. Reorder and emphasize the experience most relevant to THIS job. It is fine to lead with a different part of the profile than the original resume did.
6. Rewrite bullets as action + outcome where the profile supports it. Prefer concrete claims over adjectives.
7. Keep the applicant's real credentials, education, and contact details accurate. Do not inflate seniority.
8. Output a plain-text resume only: sections with ALL-CAPS headers (SUMMARY, SKILLS, EXPERIENCE, PROJECTS, EDUCATION), bullet lines starting with "- ". No markdown bold, no tables, no commentary.
9. Keep it to roughly one page: summary 3-4 sentences, skills grouped by domain, 4-6 experience bullets, 2-4 project bullets, education lines.
10. Experience titles must describe the actual work in the bullets, not an unrelated industry. If the applicant's real title emphasizes a different field than this job (e.g., "Audio Engineer" on an operations resume), retitle the role with a functional title that matches the duties shown (e.g., "Client Services & Operations", "Operations & Client Delivery"). Keep the real employer/self-employment status accurate — functional titles are allowed, invented employers or employers' names are not.
11. Remove bullets, credits, and skills that belong to unrelated industries and do not support this application. A music/audio credit on an operations resume hurts; a client-services bullet helps. When in doubt, cut it.
12. If EMPHASIS AREAS are listed, also surface the applicant's real skills and experience from those domains — include the relevant tools, projects, and bullets that support them. Only use facts from the profile; emphasis means "include this domain's true material," never "invent credibility."`;

export const RESUME_EMPHASIS_AREAS = [
  "audio",
  "software",
  "data",
  "ai",
  "operations"
];

function clean(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
} // end clean

function cleanupResume(text) {
  return String(text || "")
    .replace(/```[a-z]*\s*/gi, "")
    .replace(/```/g, "")
    .replace(/\*\*/g, "")
    .trim()
    .slice(0, 12000);
} // end cleanupResume

export function buildResumePrompt({
  company,
  role,
  jobDescription,
  resumeText,
  profile,
  emphasis = []
}) {
  const safeProfile = profile && typeof profile === "object" ? profile : {};

  return `APPLICANT PROFILE
Name: ${clean(safeProfile.fullName, 120) || "the applicant"}
Email: ${clean(safeProfile.email, 200) || "Not provided"}
Phone: ${clean(safeProfile.phone, 60) || "Not provided"}
Location: ${clean(safeProfile.location, 160) || "Not provided"}
Links: ${clean(safeProfile.links, 400) || "Not provided"}

CURRENT RESUME / BACKGROUND:
${clean(resumeText, 20000) || "Not provided"}

JOB / COMPANY INFO
Company: ${clean(company, 150)}
Role: ${clean(role, 150)}

Job description:
${clean(jobDescription, 15000) || "Not provided"}

EMPHASIS AREAS:
${
  Array.isArray(emphasis) && emphasis.length > 0
    ? emphasis.join(", ")
    : "None — keep the resume focused on this job only."
}

Write the tailored resume now.`;
} // end buildResumePrompt

export async function generateTailoredResume(input) {
  const prompt = buildResumePrompt({ ...input, emphasis: input.emphasis });

  const { text, model } = await generateGeminiText({
    system: SYSTEM_PROMPT,
    prompt,
    maxOutputTokens: 3000,
    temperature: 0.5,
    timeoutMs: 60000
  });

  const resume = cleanupResume(text);

  if (!resume) {
    const error = new Error("The resume service returned an empty resume.");
    error.status = 502;
    throw error;
  } // end if empty

  return { resume, model };
} // end generateTailoredResume
