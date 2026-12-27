import { MODES } from "./tracks.js";

/* Haystack-style listing facts. Structured fields win when a source provides
 * them; otherwise we detect the employment type from the listing text.
 */

const EMPLOYMENT_TYPE_LABELS = {
  FULL_TIME: "Full-time",
  PART_TIME: "Part-time",
  CONTRACT: "Contract",
  CONTRACTOR: "Contract",
  TEMPORARY: "Temporary",
  TEMP: "Temporary",
  FREELANCE: "Freelance",
  INTERN: "Internship",
  INTERNSHIP: "Internship",
  APPRENTICE: "Apprenticeship",
  APPRENTICESHIP: "Apprenticeship",
  PER_DIEM: "Per diem"
};

export function employmentTypeLabel(job) {
  const structured = EMPLOYMENT_TYPE_LABELS[
    String(job?.employmentType || "").trim().toUpperCase()
  ];

  if (structured) return structured;

  const title = String(job?.title || "");
  const text = `${title}\n${String(job?.description || "").slice(0, 4000)}`;

  if (/\bintern(?:ship|ships)?\b/i.test(title)) return "Internship";
  if (/\bapprentice(?:ship)?\b/i.test(title)) return "Apprenticeship";

  const declared = text.match(
    /employment\s+(?:type|status)\s*[:\-–—]?\s*([a-z][a-z\s-]{2,30})/i
  );

  if (declared) {
    const cleaned = declared[1].trim().toLowerCase();
    const known = Object.entries(EMPLOYMENT_TYPE_LABELS).find(
      ([key]) => key.toLowerCase().replace(/_/g, "-") === cleaned ||
        key.toLowerCase().replace(/_/g, " ") === cleaned
    );

    if (known) return known[1];
  } // end if declared

  if (/\bpart[-\s]?time\b/i.test(text)) return "Part-time";
  if (/\b(?:contract(?:or)?s?\s+(?:position|role|job|opportunity|work)|(?:position|role|job|opportunity)\s+(?:is|will be|as a)\s+(?:a\s+)?contract|contract[-\s]?(?:to[-\s]?hire|c2h)|\bc2h\b|1099|w2\s+contract)/i.test(text)) {
    return "Contract";
  } // end if contract
  if (/\btemporary\b/i.test(text)) return "Temporary";
  if (/\bfreelance\b/i.test(text)) return "Freelance";
  if (/\b(?:full[-\s]?time|fulltime)\b/i.test(text)) return "Full-time";

  return "";
} // end employmentTypeLabel

const SENIORITY_LABELS = [
  [/\b(principal|staff|distinguished|fellow)\b/i, "Staff / principal"],
  [/\b(director|head of|vp\b|vice president)\b/i, "Director"],
  [/\b(manager|engineering manager)\b/i, "Manager"],
  [/\b(senior|sr\.?|lead|principal engineer)\b/i, "Senior"],
  [/\b(mid[-\s]?level|mid level|intermediate)\b/i, "Mid-level"],
  [/\b(junior|jr\.?|associate|entry[-\s]?level|new grad|graduate|intern|apprentice|trainee|jr\b)/i, "Entry level"]
];

export function seniorityLabel(job) {
  if (job?.level === "entry-level") return "Entry level";

  const title = String(job?.title || "");

  for (const [pattern, label] of SENIORITY_LABELS) {
    if (pattern.test(title)) return label;
  } // end for patterns

  return "Level unspecified";
} // end seniorityLabel

export function workModeLabel(job, mode = "") {
  const structured = MODES[job?.workMode] || job?.workMode;

  if (structured) return structured;
  if (mode && MODES[mode]) return MODES[mode];

  return "";
} // end workModeLabel
