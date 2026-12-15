import { buildSkillGroups, cleanSkill, impliedHave, matchGroups } from "./skills.js";
import { withScores as withScoresJs } from "./listingScore.js";
import { getNativeScoring, nativeScoringInfo } from "./nativeScoring.js";
import { splitJobSections } from "./requirements.js";

const MIN_DETECTED = 3;

/* Required-section matches count for 65% of the score and all detected
 * mentions for 35%, so a "nice to have" skill cannot inflate a listing
 * the way a bare keyword count can. When a listing has no recognizable
 * requirements section the score is left untouched.
 */
const REQUIRED_WEIGHT = 0.65;
const OVERALL_WEIGHT = 0.35;

let warnedAboutFailure = false;

/**
 * Reuses the existing JavaScript vocabulary and alias mapping, then hands the
 * per-listing scanning work to Rust. Group order is preserved so
 * matchedSkills/missingSkills stay identical between engines.
 */
function prepare(jobs, track, skills) {
  const mine = [...new Set((skills || []).map(cleanSkill).filter(Boolean))];
  if (mine.length === 0) return null;

  const { groups, alias } = buildSkillGroups(track, mine);
  const have = [
    ...impliedHave(
      mine.map((skill) => alias.get(skill) ?? skill),
      track
    )
  ];

  const input = jobs.map((job) => ({
    title: String(job?.title || ""),
    description: String(job?.description || "")
  }));

  return { groups, have, input };
}

function mergeScores(jobs, rows) {
  return jobs.map((job, index) => {
    const row = rows[index] || {};

    return {
      ...job,
      matchScore: row.matchScore ?? row.match_score ?? null,
      matchedSkills: row.matchedSkills ?? row.matched_skills ?? [],
      missingSkills: row.missingSkills ?? row.missing_skills ?? []
    };
  });
}

/**
 * Forces the Rust path. Throws if the module is absent so callers can decide
 * whether to fall back. Exported for the parity test.
 */
export function withScoresNative(jobs, track, skills) {
  const scoreJobs = getNativeScoring();
  if (!scoreJobs) throw new Error("native scoring module is not loaded");

  const data = prepare(jobs, track, skills);
  if (!data) return jobs;

  const rows = scoreJobs(data.groups, data.have, data.input, MIN_DETECTED);

  if (!Array.isArray(rows) || rows.length !== jobs.length) {
    throw new Error(
      `native scoring returned ${rows?.length ?? "no"} rows for ${jobs.length} jobs`
    );
  }

  return mergeScores(jobs, rows);
}

function applyRequirementWeights(jobs, track, skills) {
  const data = prepare(jobs, track, skills);
  if (!data) return jobs;

  const { groups } = data;
  const have = new Set(data.have);

  return jobs.map((job) => {
    if (typeof job.matchScore !== "number") return job;

    const { requiredText, preferredText, foundSections } = splitJobSections(
      job.description
    );

    if (!foundSections) return job;

    const fullText = cleanSkill(`${job.title || ""} ${job.description || ""}`);
    const overall = matchGroups(fullText, groups, have);

    if (!overall.detected.length) return job;

    const required = matchGroups(cleanSkill(requiredText), groups, have);
    const preferred = preferredText
      ? matchGroups(cleanSkill(preferredText), groups, have)
      : { detected: [], matched: [] };

    const requiredTotal = required.detected.length;

    if (!requiredTotal) return job;

    const requiredRatio = required.matched.length / requiredTotal;
    const overallRatio = overall.matched.length / overall.detected.length;
    const weighted =
      REQUIRED_WEIGHT * requiredRatio + OVERALL_WEIGHT * overallRatio;

    return {
      ...job,
      matchScore: Math.max(1, Math.round(weighted * 100) / 10),
      requiredMatched: required.matched.length,
      requiredTotal,
      preferredMatched: preferred.matched.length,
      preferredTotal: preferred.detected.length
    };
  });
} // end applyRequirementWeights

/**
 * Same contract as listingScore.withScores. Rust is used automatically when
 * the native module is built. Set USE_RUST_SCORING=0 (or false) to force the
 * JavaScript scorer. Any native failure also returns to JavaScript.
 * Requirement weighting runs on top of either engine so both stay aligned.
 */
export function withScores(jobs, track, skills) {
  let scored;

  if (!rustAllowed() || !getNativeScoring()) {
    scored = withScoresJs(jobs, track, skills);
  } else {
    try {
      scored = withScoresNative(jobs, track, skills);
    } catch (error) {
      if (!warnedAboutFailure) {
        warnedAboutFailure = true;
        console.error(
          "Rust scoring unavailable; using the JavaScript scorer:",
          error.message
        );
      }
      scored = withScoresJs(jobs, track, skills);
    }
  }

  return applyRequirementWeights(scored, track, skills);
}

function rustAllowed() {
  const setting = process.env.USE_RUST_SCORING;
  return setting !== "0" && setting !== "false";
}

export function scoringStatus() {
  const native = nativeScoringInfo();
  const rustEnabled = rustAllowed();
  const usingRust = rustEnabled && native.available;

  return {
    engine: usingRust ? "rust" : "javascript",
    rustEnabled,
    nativeAvailable: native.available,
    loadError: native.loadError ? "native module not loaded" : null
  };
}
