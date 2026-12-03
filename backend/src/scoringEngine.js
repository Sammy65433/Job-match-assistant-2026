import { buildSkillGroups, cleanSkill } from "./skills.js";
import { withScores as withScoresJs } from "./listingScore.js";
import { getNativeScoring, nativeScoringInfo } from "./nativeScoring.js";

const MIN_DETECTED = 3;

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
  const have = [...new Set(mine.map((skill) => alias.get(skill) ?? skill))];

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

/**
 * Same contract as listingScore.withScores. Rust is used automatically when
 * the native module is built. Set USE_RUST_SCORING=0 (or false) to force the
 * JavaScript scorer. Any native failure also returns to JavaScript.
 */
export function withScores(jobs, track, skills) {
  if (!rustAllowed() || !getNativeScoring()) {
    return withScoresJs(jobs, track, skills);
  }

  try {
    return withScoresNative(jobs, track, skills);
  } catch (error) {
    if (!warnedAboutFailure) {
      warnedAboutFailure = true;
      console.error(
        "Rust scoring unavailable; using the JavaScript scorer:",
        error.message
      );
    }
    return withScoresJs(jobs, track, skills);
  }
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
