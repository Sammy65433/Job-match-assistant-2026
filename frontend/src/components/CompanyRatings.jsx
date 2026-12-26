import { Star } from "lucide-react";

const CATEGORY_ROWS = [
  ["careerOpportunities", "Career opportunities"],
  ["compensation", "Comp & benefits"],
  ["culture", "Culture & values"],
  ["seniorManagement", "Senior management"],
  ["workLifeBalance", "Work/Life balance"]
];

function scoreText(value) {
  return typeof value === "number" && Number.isFinite(value)
    ? value.toFixed(1)
    : "—";
} // end scoreText

function percentText(value) {
  return typeof value === "number" && Number.isFinite(value)
    ? `${Math.round(value)}%`
    : "—";
} // end percentText

export default function CompanyRatings({ ratings, loading, onGenerate }) {
  if (!ratings) {
    return (
      <div className="ratings-panel">
        <button
          type="button"
          className="secondary"
          onClick={onGenerate}
          disabled={loading}
        >
          <Star size={16} aria-hidden="true" />
          {loading ? "Estimating ratings..." : "Get ratings estimate"}
        </button>
      </div>
    );
  } // end if no ratings

  const categories = ratings.categories || {};
  const hasCategories = CATEGORY_ROWS.some(
    ([key]) => typeof categories[key] === "number"
  );

  return (
    <div className="ratings-panel">
      <div className="ratings-head">
        <h4>
          <Star size={16} aria-hidden="true" /> Ratings
        </h4>
        <span className="ratings-estimate">AI estimate</span>
        <button
          type="button"
          className="secondary ratings-refresh"
          onClick={onGenerate}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      <div className="ratings-summary-grid">
        <div className="ratings-score">
          <strong>{scoreText(ratings.overall)}</strong>
          <span>/ 5</span>
        </div>
        <dl className="ratings-facts">
          <div>
            <dt>Recommend to a friend</dt>
            <dd>{percentText(ratings.recommendPercent)}</dd>
          </div>
          <div>
            <dt>Approve of CEO</dt>
            <dd>{percentText(ratings.ceoApproval)}</dd>
          </div>
        </dl>
      </div>

      {hasCategories && (
        <div className="ratings-cats">
          {CATEGORY_ROWS.map(([key, label]) => {
            const value = categories[key];

            if (typeof value !== "number") return null;

            return (
              <div key={key} className="ratings-cat">
                <span className="ratings-cat-label">{label}</span>
                <span className="ratings-cat-score">{scoreText(value)}</span>
                <span
                  className="ratings-cat-bar"
                  aria-hidden="true"
                >
                  <span
                    className="ratings-cat-fill"
                    style={{ width: `${Math.min(100, (value / 5) * 100)}%` }}
                  />
                </span>
              </div>
            );
          })}
        </div>
      )}

      {(ratings.pros?.length > 0 || ratings.cons?.length > 0) && (
        <div className="ratings-pros-cons">
          {ratings.pros?.length > 0 && (
            <div>
              <h5>Pros</h5>
              <ul>
                {ratings.pros.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          )}
          {ratings.cons?.length > 0 && (
            <div>
              <h5>Cons</h5>
              <ul>
                {ratings.cons.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {ratings.summary && <p className="insights-note">{ratings.summary}</p>}

      <p className="fit-note">
        Estimated from general reputation knowledge — not live review-site
        data. Verify on Glassdoor, Indeed, or Levels.fyi before relying on it.
      </p>
    </div>
  );
} // end CompanyRatings
