import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

import { postedDateInfo } from "../listingKeys.js";

export default function CompanyJobs({ job, request }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const company = String(job?.company || "").trim();

  async function toggle() {
    if (open) {
      setOpen(false);
      return;
    } // end if closing

    setOpen(true);

    if (result || loading) return;

    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();

      if (company) params.set("company", company);
      if (job?.url) params.set("url", job.url);

      const data = await request(
        `/api/discover/company-jobs?${params.toString()}`
      );
      setResult(data);
    } catch (err) {
      setError(err.message);
      setResult({ jobs: [], supported: false });
    } finally {
      setLoading(false);
    }
  } // end toggle

  if (!company) return null;

  const jobs = result?.jobs || [];
  const supported = result ? result.supported !== false : true;

  return (
    <div className="company-jobs">
      <button
        type="button"
        className="secondary"
        onClick={toggle}
        aria-expanded={open}
      >
        {open ? (
          <ChevronUp size={15} aria-hidden="true" />
        ) : (
          <ChevronDown size={15} aria-hidden="true" />
        )}
        More jobs at {company}
      </button>

      {open && (
        <div className="company-jobs-list">
          {loading && <p className="fit-note">Checking {company}&apos;s board…</p>}

          {!loading && error && <p className="error">{error}</p>}

          {!loading && !error && result && !supported && (
            <p className="fit-note">
              No public job board found for {company}. Try Paste description to
              score or Add a job found here instead.
            </p>
          )}

          {!loading && !error && supported && jobs.length === 0 && (
            <p className="fit-note">
              No other current openings found for {company}
              {result?.note ? ` — ${result.note}` : "."}
            </p>
          )}

          {!loading && jobs.length > 0 && (
            <ul>
              {jobs.map((item) => {
                const dateInfo = postedDateInfo(item);

                return (
                  <li key={item.id || item.url}>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {item.title || "Untitled role"}
                    </a>
                    <span className="company-jobs-meta">
                      {[
                        item.location,
                        dateInfo.label,
                        item.source
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
} // end CompanyJobs
