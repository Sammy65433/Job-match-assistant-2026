import {
  employmentTypeLabel,
  seniorityLabel,
  workModeLabel
} from "../jobFields.js";

function asList(value) {
  return Array.isArray(value) ? value.filter(Boolean) : [];
} // end asList

export default function JobComparison({ job, mode = "" }) {
  const matched = asList(job.matchedSkills);
  const missing = asList(job.missingSkills);
  const detected = matched.length + missing.length;

  const bullets = [];

  if (detected > 0) {
    const ratio = matched.length / detected;
    bullets.push({
      tone: ratio >= 0.5 ? "meets" : "missing",
      text: `${matched.length} of ${detected} skills on this listing are on your profile.`
    });
  } // end if skills detected

  if (
    typeof job.requiredTotal === "number" &&
    job.requiredTotal > 0 &&
    typeof job.requiredMatched === "number"
  ) {
    bullets.push({
      tone: job.requiredMatched / job.requiredTotal >= 0.5 ? "meets" : "missing",
      text: `${job.requiredMatched} of ${job.requiredTotal} required skills matched${
        typeof job.preferredTotal === "number" && job.preferredTotal > 0
          ? ` · ${job.preferredMatched ?? "?"} of ${job.preferredTotal} preferred matched`
          : ""
      }.`
    });
  } // end if required counts

  if (
    typeof job.experienceRequired === "number" &&
    typeof job.experienceYears === "number"
  ) {
    const meets = job.experienceYears >= job.experienceRequired;
    bullets.push({
      tone: meets ? "meets" : "missing",
      text: `Asks ~${job.experienceRequired}+ years of experience — you listed ${job.experienceYears}.${
        meets ? "" : " Below the ask."
      }`
    });
  } // end if experience

  const modeLabel = workModeLabel(job, mode);
  const location = String(job.location || "").trim();

  if (modeLabel || location) {
    bullets.push({
      tone: "info",
      text: `Listed as ${[modeLabel, location].filter(Boolean).join(" · ") || "location not specified"}.`
    });
  } // end if location

  if (job.salary) {
    bullets.push({ tone: "info", text: `Pay listed: ${job.salary}.` });
  } // end if salary

  if (job.level === "entry-level" || seniorityLabel(job) !== "Level unspecified") {
    bullets.push({
      tone: "info",
      text: `Advertised at ${seniorityLabel(job).toLowerCase()} level${
        employmentTypeLabel(job) ? ` · ${employmentTypeLabel(job)}` : ""
      }.`
    });
  } // end if level

  if (bullets.length < 2) return null;

  return (
    <section
      className="job-comparison"
      aria-label="How this compares to your profile"
    >
      <h4>How this compares to your profile</h4>
      <ul>
        {bullets.map((bullet, index) => (
          <li key={index} className={`compare-${bullet.tone}`}>
            <span aria-hidden="true">
              {bullet.tone === "meets" ? "✓" : bullet.tone === "missing" ? "✕" : "•"}
            </span>
            {bullet.text}
          </li>
        ))}
      </ul>
    </section>
  );
} // end JobComparison
