/* Heuristic parser for a full copied job-listing page. Boards lay listings
 * out differently, so this extracts the most likely title, company,
 * description, URL, and required-skills line, then the user reviews the
 * filled form before scoring. It never submits anything on its own.
 */

const STOP_RE =
  /similar jobs|related jobs|recommended jobs|people also|job alert|search all|looking to hire|we help companies|please contact|additional information|keywords?:|dice id|position id|^posted .*(ago|days)|^updated .*(ago|hours)|privacy policy|terms of|terms &|copyright|©|end user license|do not sell|attributions|knowledge center|get the .* app|unlock your|sign in to (apply|continue)|create (job )?alert/i;

const ROLE_RE =
  /\b(engineer|developer|development|designer|manager|management|analyst|scientist|architect|intern(ship)?|consultant|specialist|administrator|director|lead\b|head of|recruiter|marketer|marketing|writer|editor|copywriter|accountant|nurse|technician|technologist|support specialist|sales|product manager|programmer|devops|sre\b|qa\b|quality assurance|mobile|frontend|front-end|backend|back-end|full.?stack|software|data scientist|data analyst|machine learning|artificial intelligence|\bai\b|blockchain|cloud|security|network engineer|systems? engineer|help ?desk|operations|coordinator|assistant|associate|vice president|\bvp\b|president|officer|attorney|lawyer|teacher|instructor|professor|researcher|physician|therapist|electrician|mechanic|driver|chef|bartender|server|cashier|warehouse|laborer|foreman|supervisor|estimator|surveyor|draftsman|biomedical|pharmacist|dentist|veterinarian|paralegal|executive|chief|solutions architect|implementation|trainer|technician)\b/i;

const SKIP_ABOVE_RE =
  /^(apply|sj|job search|companies|career resources|career advice|home|search|menu|sign in|log ?in|sign up|jobs?|remote|hybrid|on-?site|full time|part time|contract|contractor|internship|temporary|fitment|match score.*|dice|location.*|salary.*|posted.*|updated.*|•+|[•\-–—*\s]+|[a-z]{1,3}\s.*(ago|days?|hours?|minutes?))$/i;

const DESC_HEADER_RE =
  /^(job description|description|about the (role|job|position|company|team)|the role|overview|responsibilities|what you.ll do|who you are|about us|company description)$/i;

const NOISE_LINE_RE =
  /^(apply|show more|show less|full time|part time|contract|contractor|internship|temporary|permanent|on-?site|remote|hybrid|fitment|summary|job details|job description|company description|skills|focus|meets|missing|learn more.*|create (job )?alert.*|similar jobs.*|search all.*|search for jobs.*|jobs directory.*|company directory.*|career advice.*|employers.*|post jobs.*|find candidates.*|build employer brand.*|view integrations.*|recruiting advice.*|hiring resources.*|company information.*|about us.*|work at .*|contact us.*|request a demo.*|support.*|privacy.*|terms.*|end user license.*|attributions.*|do not sell.*|get the .* app.*|unlock your.*|copyright.*|©.*|technology professionals.*|remote jobs at.*|all your information.*|employers have access.*|the position description.*|looking to (hire|find).*|we help companies.*|please contact.*|dice id:.*|position id:.*|keywords?:.*|additional information.*|benefits include.*)$/i;

const TECH_STACK_RE = /tech.?stack\s*[:\-–]\s*(.+)$/i;

const URL_RE = /https?:\/\/[^\s"'<>)\]]+/i;

function cleanLines(text) {
  return String(text || "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
} // end cleanLines

function findStopIndex(lines) {
  return lines.findIndex((line) => STOP_RE.test(line));
} // end findStopIndex

function looksLikeTitle(line) {
  return (
    line.length >= 8 &&
    line.length <= 140 &&
    !URL_RE.test(line) &&
    !/^https?:/i.test(line) &&
    ROLE_RE.test(line) &&
    !line.endsWith(":") &&
    !/\b(jobs?|careers?|hiring|apply now|learn more)\b/i.test(
      line.replace(ROLE_RE, "")
    )
  );
} // end looksLikeTitle

export function parsePastedListing(rawText) {
  const allLines = cleanLines(rawText);
  const stopIndex = findStopIndex(allLines);
  const lines =
    stopIndex === -1 ? allLines : allLines.slice(0, stopIndex);

  const result = {
    title: "",
    company: "",
    description: "",
    requiredSkills: "",
    url: ""
  };

  const urlMatch = String(rawText || "").match(URL_RE);

  if (urlMatch) {
    result.url = urlMatch[0].replace(/[.,;:!?)\]]+$/, "");
  } // end if url

  const titleIndex = lines.findIndex(looksLikeTitle);

  if (titleIndex === -1) return result;

  result.title = lines[titleIndex];

  for (let i = titleIndex - 1; i >= 0; i--) {
    const candidate = lines[i];

    if (SKIP_ABOVE_RE.test(candidate)) continue;
    if (candidate === result.title) continue;
    if (/\b(ago|days?|hours?|minutes?)\b/i.test(candidate)) continue;
    if (URL_RE.test(candidate)) continue;

    result.company = candidate;
    break;
  } // end for company

  let descStart = -1;

  for (let i = titleIndex + 1; i < lines.length; i++) {
    if (DESC_HEADER_RE.test(lines[i])) {
      descStart = i + 1;
      break;
    } // end if header
  } // end for header

  const descLines =
    descStart === -1
      ? lines.slice(titleIndex + 1)
      : lines.slice(descStart);

  const kept = [];

  for (const line of descLines) {
    if (line === result.title) continue;
    if (NOISE_LINE_RE.test(line)) continue;
    kept.push(line);
  } // end for desc lines

  result.description = kept.join("\n").slice(0, 9500);

  for (const line of lines) {
    const stack = line.match(TECH_STACK_RE);

    if (stack) {
      result.requiredSkills = stack[1]
        .split(/[,;•·]/)
        .map((skill) => skill.trim().replace(/^and\s+/i, "").replace(/[.\s]+$/, ""))
        .filter(Boolean)
        .slice(0, 30)
        .join(", ")
        .slice(0, 600);
      break;
    } // end if stack
  } // end for skills

  return result;
} // end parsePastedListing
