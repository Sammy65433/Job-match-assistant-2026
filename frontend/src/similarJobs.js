import { listingDoneKey, normalizeText } from "./listingKeys.js";

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "any",
  "for",
  "from",
  "in",
  "of",
  "or",
  "the",
  "to",
  "with",
  "remote",
  "job",
  "jobs"
]);

function words(value) {
  return normalizeText(value)
    .split(" ")
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word));
} // end words

function overlapScore(base, candidate) {
  let score = 0;
  const baseText = new Set([
    ...words(base.title),
    ...words(base.description).slice(0, 120)
  ]);

  for (const word of new Set(words(candidate.title))) {
    if (baseText.has(word)) score += 3;
  } // end title overlap

  for (const word of new Set(words(candidate.description).slice(0, 120))) {
    if (baseText.has(word)) score += 1;
  } // end description overlap

  const baseSkills = new Set((base.matchedSkills || []).map(normalizeText));

  for (const skill of candidate.matchedSkills || []) {
    if (baseSkills.has(normalizeText(skill))) score += 2;
  } // end skill overlap

  if (base.levelGroup && base.levelGroup === candidate.levelGroup) score += 1;
  if (base.source && base.source === candidate.source) score += 1;

  return score;
} // end overlapScore

export function similarJobs(jobs, selected, limit = 5) {
  if (!selected) return [];

  const selectedKey = listingDoneKey(selected);

  return (Array.isArray(jobs) ? jobs : [])
    .filter((job) => listingDoneKey(job) !== selectedKey)
    .map((job) => ({ job, score: overlapScore(selected, job) }))
    .filter((entry) => entry.score >= 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.job);
} // end similarJobs
