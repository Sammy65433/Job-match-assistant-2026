import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);

const nativePath = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "native",
  "jat_core.node"
);

let native = null;
let loadError = null;

try {
  native = require(nativePath);
} catch (error) {
  // A missing native build is expected on a plain npm install. The scoring
  // engine falls back to the JavaScript implementation in that case.
  loadError = error;
}

/**
 * Returns the native `scoreJobs` function, or null when the module is not
 * built/loadable. Accepts either camelCase (napi default) or snake_case.
 */
export function getNativeScoring() {
  if (!native) return null;

  const scoreJobs = native.scoreJobs ?? native.score_jobs;
  return typeof scoreJobs === "function" ? scoreJobs.bind(native) : null;
}

export function nativeScoringInfo() {
  const available = Boolean(getNativeScoring());

  return {
    available,
    path: nativePath,
    loadError: loadError ? loadError.message : null
  };
}
