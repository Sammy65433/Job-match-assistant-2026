import { useState } from "react";
import { Sparkles } from "lucide-react";

import { listingDoneKey } from "../listingKeys.js";

const DNA_ROWS = [
  ["complexity", "Job complexity", "Easy", "Hard"],
  ["pace", "Pace & pressure", "Relaxed", "Fast-paced"],
  ["autonomy", "Autonomy level", "Guided", "Full ownership"],
  ["collaboration", "Communication load", "Independent", "Collaborative"]
];

function cacheKeyFor(job) {
  const key =
    (job?._id && `saved:${job._id}`) ||
    listingDoneKey(job) ||
    `${job?.company || ""}-${job?.title || ""}`;

  return `job-match-assistant:insights:${key}`;
} // end cacheKeyFor

function readCache(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
} // end readCache

function writeCache(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Caching is best-effort.
  }
} // end writeCache

function formatMoney(amount, currency, period) {
  if (typeof amount !== "number" || !Number.isFinite(amount)) return "";

  const code = /^[A-Z]{3}$/.test(currency || "") ? currency : "";
  const per =
    period === "monthly"
      ? "/mo"
      : period === "hourly"
        ? "/hr"
        : "/yr";

  try {
    return `${code ? `${code} ` : ""}${new Intl.NumberFormat([], {
      notation: amount >= 10000 ? "compact" : "standard",
      maximumFractionDigits: 0
    }).format(amount)}${per}`;
  } catch {
    return `${amount}${per}`;
  }
} // end formatMoney

function DnaBar({ score }) {
  return (
    <span className="dna-bar" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((step) => (
        <span
          key={step}
          className={`dna-seg${score >= step ? " on" : ""}`}
        />
      ))}
    </span>
  );
} // end DnaBar

export default function JobInsights({
  job,
  track,
  resumeText = "",
  request
}) {
  const cacheKey = cacheKeyFor(job);
  const [cached] = useState(() => readCache(cacheKey));
  const [result, setResult] = useState(cached);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const hasDna = DNA_ROWS.some(
    ([field]) => typeof result?.roleDna?.[field] === "number"
  );

  async function generate() {
    setLoading(true);
    setError("");

    try {
      const data = await request("/api/job-insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          track,
          title: job.title,
          company: job.company || "Company not listed",
          description: job.description || "",
          salary: job.salary || "",
          location: job.location || "",
          workMode: job.workMode || "",
          resumeText
        })
      });

      setResult(data.insights);
      writeCache(cacheKey, data.insights);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  } // end generate

  if (!result) {
    return (
      <div className="job-insights">
        <button
          type="button"
          className="secondary"
          onClick={generate}
          disabled={loading}
        >
          <Sparkles size={16} aria-hidden="true" />
          {loading ? "Analyzing listing..." : "Get job insights"}
        </button>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
      </div>
    );
  } // end if no result

  const { roleDna, salary, coreSkills, interview } = result;
  const hasSalary =
    salary?.disclosed ||
    salary?.estimatedMedian ||
    salary?.marketLow ||
    salary?.marketHigh;

  return (
    <div className="job-insights">
      <p className="insights-head">
        <Sparkles size={15} aria-hidden="true" /> Job insights
        <button
          type="button"
          className="secondary insights-refresh"
          onClick={generate}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </p>

      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}

      {hasDna && (
        <section className="insights-block" aria-label="Role DNA">
          <h4>Role DNA</h4>
          <div className="dna-grid">
            {DNA_ROWS.map(([field, label, low, high]) => {
              const score = roleDna?.[field];

              return (
                <div key={field} className="dna-row">
                  <div className="dna-labels">
                    <span>{label}</span>
                    <strong>
                      {typeof score === "number" ? `${score}/5` : "—"}
                    </strong>
                  </div>
                  <DnaBar score={typeof score === "number" ? score : 0} />
                  <div className="dna-ends">
                    <span>{low}</span>
                    <span>{high}</span>
                  </div>
                </div>
              );
            })}
          </div>
          {roleDna?.insight && (
            <p className="insights-note">
              <strong>AI insight:</strong> {roleDna.insight}
            </p>
          )}
        </section>
      )}

      {hasSalary && (
        <section className="insights-block" aria-label="Salary analysis">
          <h4>Salary analysis</h4>
          <div className="salary-grid">
            {salary.disclosed && (
              <div>
                <span className="salary-cap">Disclosed in listing</span>
                <strong>{salary.disclosed}</strong>
              </div>
            )}
            {salary.estimatedMedian && (
              <div>
                <span className="salary-cap">Estimated job median</span>
                <strong>
                  {formatMoney(
                    salary.estimatedMedian,
                    salary.currency,
                    salary.period
                  )}
                </strong>
              </div>
            )}
            {(salary.marketLow || salary.marketHigh) && (
              <div>
                <span className="salary-cap">Market range</span>
                <strong>
                  {formatMoney(salary.marketLow, salary.currency, salary.period)}
                  {salary.marketLow && salary.marketHigh ? " – " : ""}
                  {formatMoney(salary.marketHigh, salary.currency, salary.period)}
                </strong>
              </div>
            )}
          </div>
          {salary.insight && (
            <p className="insights-note">
              <strong>AI insight:</strong> {salary.insight}
            </p>
          )}
        </section>
      )}

      {coreSkills?.length > 0 && (
        <section className="insights-block" aria-label="Core skills">
          <h4>Core skills</h4>
          <div className="skill-chips">
            {coreSkills.map((skill) => (
              <span key={skill} className="skill-chip meets">
                {skill}
              </span>
            ))}
          </div>
        </section>
      )}

      {interview?.length > 0 && (
        <section className="insights-block" aria-label="Sample interview questions">
          <h4>Sample interview questions</h4>
          <ol className="insights-qa">
            {interview.map((item, index) => (
              <li key={`${index}-${item.question}`}>
                <strong>{item.question}</strong>
                <p>{item.answer}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
} // end JobInsights
