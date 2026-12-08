/* Splits a job description into "required" and "preferred" text so the
 * scorer can weight must-have skills above nice-to-haves. This is a
 * heuristic: it looks for common section headings and falls back to the
 * whole description when none are found.
 */

const REQUIRED_HEADING =
  /\b(requirements?|qualifications?|what (?:you'll|you will|we're|we are|i'm|i am) (?:need|looking for|seeking)|must[-\s]?haves?|minimum qualifications?|basic qualifications?|who you are|your background|what you'll bring|day[-\s]?to[-\s]?day|tech stack|skills?(?:\s*(?:&|and)\s*experience)?)\b/i;

const PREFERRED_HEADING =
  /\b(preferred qualifications?|nice[-\s]?to[-\s]?have|bonus points?|a plus|desired (?:skills?|qualifications?|experience)|plus)\b/i;

function headingIndex(text, pattern, from = 0) {
  const match = pattern.exec(text.slice(from));
  return match ? from + match.index : -1;
} // end headingIndex

/**
 * Returns { requiredText, preferredText, foundSections }.
 * When no headings are found, requiredText is the whole description and
 * preferredText is empty, which leaves scoring unchanged.
 */
export function splitJobSections(description) {
  const text = typeof description === "string" ? description : "";

  if (!text.trim()) {
    return { requiredText: "", preferredText: "", foundSections: false };
  } // end if empty

  const requiredAt = headingIndex(text, REQUIRED_HEADING);
  const preferredAt = headingIndex(text, PREFERRED_HEADING);

  if (requiredAt === -1 && preferredAt === -1) {
    return { requiredText: text, preferredText: "", foundSections: false };
  } // end if no sections

  // Required section runs from its heading to the preferred heading (or end).
  // When only a preferred heading exists, everything before it is required.
  const requiredStart = requiredAt === -1 ? 0 : requiredAt;
  const requiredEnd =
    preferredAt === -1
      ? text.length
      : preferredAt > requiredStart
        ? preferredAt
        : text.length;

  const requiredText = text.slice(requiredStart, requiredEnd);
  const preferredText =
    preferredAt === -1 ? "" : text.slice(preferredAt);

  return { requiredText, preferredText, foundSections: true };
} // end splitJobSections
