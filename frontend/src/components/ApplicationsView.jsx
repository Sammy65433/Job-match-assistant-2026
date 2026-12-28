import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, ClipboardList, ExternalLink, Search } from "lucide-react";

import SavedJobCard from "./SavedJobCard.jsx";
import { fitForScore, formatScore, TRACKS } from "../tracks.js";

const STAGE_OPTIONS = [
  ["saved", "Saved"],
  ["ready", "Ready to apply"],
  ["applied", "Applied"],
  ["interview", "Interview"],
  ["closed", "Closed"],
  ["rejected", "Not selected"]
];

const STAGE_ORDER = [
  "applied",
  "interview",
  "saved",
  "ready",
  "closed",
  "rejected"
];

const STAGE_LABELS = Object.fromEntries(STAGE_OPTIONS);

function stageOf(job) {
  return job.status || "saved";
} // end stageOf

function sortDate(job) {
  const raw = job.appliedAt || job.interviewAt || job.updatedAt || job.createdAt;
  const time = raw ? Date.parse(raw) : NaN;
  return Number.isFinite(time) ? time : 0;
} // end sortDate

function formatDate(value) {
  if (!value) return "—";

  const time = Date.parse(value);

  return Number.isFinite(time)
    ? new Date(time).toLocaleDateString([], { dateStyle: "medium" })
    : "—";
} // end formatDate

function jobSearchText(job) {
  return [
    job.title,
    job.company,
    job.description,
    Array.isArray(job.requiredSkills) ? job.requiredSkills.join(" ") : "",
    Array.isArray(job.matchedSkills) ? job.matchedSkills.join(" ") : "",
    job.source,
    job.salary,
    job.summary,
    TRACKS[job.track]?.label || job.track || ""
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
} // end jobSearchText

function matchesQuery(job, tokens) {
  const text = jobSearchText(job);
  return tokens.every((token) => text.includes(token));
} // end matchesQuery

export default function ApplicationsView({
  track,
  savedJobs,
  loading,
  error,
  resumeText,
  skillText,
  request,
  onStatusChange,
  onInterviewsChange,
  onWriteCoverLetter,
  onWriteResume,
  onEditSkills,
  onResearchCompany,
  onError,
  doneKeys
}) {
  const [stageFilter, setStageFilter] = useState("all");
  const [expandedId, setExpandedId] = useState(null);
  const [query, setQuery] = useState("");
  const [allJobs, setAllJobs] = useState(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");

  const searching = query.trim().length >= 2;
  const requestRef = useRef(request);
  requestRef.current = request;

  useEffect(() => {
    if (!searching) return;

    let active = true;
    const timer = window.setTimeout(async () => {
      setSearchLoading(true);
      setSearchError("");

      try {
        const data = await requestRef.current("/api/saved-jobs?track=all");

        if (active) {
          setAllJobs(Array.isArray(data.savedJobs) ? data.savedJobs : []);
        }
      } catch (err) {
        if (active) setSearchError(err.message);
      } finally {
        if (active) setSearchLoading(false);
      }
    }, 300);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [searching]);

  const searchResults = useMemo(() => {
    if (!searching || !allJobs) return [];

    const tokens = query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 8);

    return allJobs.filter((job) => matchesQuery(job, tokens));
  }, [searching, allJobs, query]);

  const counts = useMemo(() => {
    const totals = {};

    for (const job of savedJobs) {
      const stage = stageOf(job);
      totals[stage] = (totals[stage] || 0) + 1;
    }

    return totals;
  }, [savedJobs]);

  const rows = useMemo(() => {
    const filtered = savedJobs.filter(
      (job) => stageFilter === "all" || stageOf(job) === stageFilter
    );

    return [...filtered].sort((a, b) => sortDate(b) - sortDate(a));
  }, [savedJobs, stageFilter]);

  function toggleExpanded(jobId) {
    setExpandedId((current) => (current === jobId ? null : jobId));
  } // end toggleExpanded

  return (
    <section aria-label="Job applications">
      <h2>
        <ClipboardList size={22} aria-hidden="true" />
        My applications: {TRACKS[track].label}
      </h2>
      <p>
        Every saved job and its stage in one place — like the school career
        portal. Marking a listing done on Recommended Jobs files it here as
        Applied automatically. Open a row for resume comparison, requirement
        explanations, cover letters, and interview prep.
      </p>

      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}

      <div className="app-search">
        <Search size={16} aria-hidden="true" />
        <input
          id="applications-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search every job you've saved — any career track, title, company, skill, or pay"
          aria-label="Search all saved jobs"
        />
      </div>

      {searching && (
        <section aria-label="Search results" className="app-search-results">
          <h3>
            Search results
            {allJobs ? ` (${searchResults.length} of ${allJobs.length})` : ""}
          </h3>
          <p className="fit-note">
            Searching all career tracks — title, company, description, skills,
            source, and pay.
          </p>

          {searchLoading && <p>Searching your saved jobs...</p>}
          {searchError && (
            <p role="alert" className="error">
              {searchError}
            </p>
          )}

          {!searchLoading && !searchError && allJobs && searchResults.length === 0 && (
            <p>No saved jobs match “{query.trim()}”.</p>
          )}

          {!searchLoading && searchResults.length > 0 && (
            <table className="applications-table">
              <thead>
                <tr>
                  <th aria-label="Expand" />
                  <th>Job</th>
                  <th>Company</th>
                  <th>Track</th>
                  <th>Source</th>
                  <th>Pay</th>
                  <th>Match</th>
                  <th>Stage</th>
                  <th>Date applied</th>
                  <th>Link</th>
                </tr>
              </thead>
              <tbody>
                {searchResults.map((job) => (
                  <ApplicationRows
                    key={job._id}
                    job={job}
                    expanded={expandedId === job._id}
                    track={job.track || track}
                    resumeText={resumeText}
                    skillText={skillText}
                    request={request}
                    onStatusChange={onStatusChange}
                    onInterviewsChange={onInterviewsChange}
                    onWriteCoverLetter={onWriteCoverLetter}
                    onWriteResume={onWriteResume}
                    onEditSkills={onEditSkills}
                    onResearchCompany={onResearchCompany}
                    onError={onError}
                    onToggle={() =>
                      setExpandedId((current) =>
                        current === job._id ? null : job._id
                      )
                    }
                    doneMarked={isDoneMarked(job, doneKeys)}
                    showTrack
                  />
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {!searching && loading && <p>Loading applications...</p>}

      {!searching && !loading && !error && savedJobs.length === 0 && (
        <p>
          No applications yet. Save a listing or mark one done and it will show
          up here.
        </p>
      )}

      {!searching && savedJobs.length > 0 && (
        <>
          <div className="filter-actions" role="group" aria-label="Filter by stage">
            <button
              type="button"
              aria-pressed={stageFilter === "all"}
              onClick={() => setStageFilter("all")}
            >
              All ({savedJobs.length})
            </button>
            {STAGE_ORDER.filter((stage) => counts[stage]).map((stage) => (
              <button
                key={stage}
                type="button"
                aria-pressed={stageFilter === stage}
                onClick={() => setStageFilter(stage)}
              >
                {STAGE_LABELS[stage]} ({counts[stage]})
              </button>
            ))}
          </div>

          {rows.length === 0 ? (
            <p>No jobs in this stage.</p>
          ) : (
            <table className="applications-table">
              <thead>
                <tr>
                  <th aria-label="Expand" />
                  <th>Job</th>
                  <th>Company</th>
                  <th>Source</th>
                  <th>Pay</th>
                  <th>Match</th>
                  <th>Stage</th>
                  <th>Done</th>
                  <th>Date applied</th>
                  <th>Closes</th>
                  <th>Link</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((job) => {
                  const expanded = expandedId === job._id;

                  return (
                    <ApplicationRows
                      key={job._id}
                      job={job}
                      expanded={expanded}
                      track={track}
                      resumeText={resumeText}
                      skillText={skillText}
                      request={request}
                      onStatusChange={onStatusChange}
                      onInterviewsChange={onInterviewsChange}
                      onWriteCoverLetter={onWriteCoverLetter}
                      onWriteResume={onWriteResume}
                      onEditSkills={onEditSkills}
                      onResearchCompany={onResearchCompany}
                      onError={onError}
                      onToggle={() => toggleExpanded(job._id)}
                      doneMarked={isDoneMarked(job, doneKeys)}
                    />
                  );
                })}
              </tbody>
            </table>
          )}
        </>
      )}
    </section>
  );
} // end ApplicationsView

function isDoneMarked(job, doneKeys) {
  if (!doneKeys || !job?.source || !job?.sourceJobId) return false;

  return doneKeys.has(`${job.source}:${job.sourceJobId}`);
} // end isDoneMarked

function ApplicationRows({
  job,
  expanded,
  track,
  resumeText,
  skillText,
  request,
  onStatusChange,
  onInterviewsChange,
  onWriteCoverLetter,
  onWriteResume,
  onEditSkills,
  onResearchCompany,
  onError,
  onToggle,
  doneMarked,
  showTrack = false
}) {
  return (
    <>
      <tr className={`stage-${stageOf(job)}${expanded ? " app-row-open" : ""}`}>
        <td>
          <button
            type="button"
            className="secondary app-expand"
            onClick={onToggle}
            aria-expanded={expanded}
            aria-label={expanded ? "Hide details" : "Show details"}
          >
            {expanded ? (
              <ChevronDown size={15} aria-hidden="true" />
            ) : (
              <ChevronRight size={15} aria-hidden="true" />
            )}
          </button>
        </td>
        <td>
          <strong>{job.title}</strong>
        </td>
        <td>{job.company || "—"}</td>
        {showTrack && <td>{TRACKS[job.track]?.label || job.track || "—"}</td>}
        <td>{job.source || "—"}</td>
        <td className="app-pay">{job.salary || "—"}</td>
        <td>
          {typeof job.matchScore === "number" ? (
            <span
              className={`match-pill match-${fitForScore(job.matchScore)?.tone || "neutral"}`}
            >
              {formatScore(job.matchScore)}/10
            </span>
          ) : (
            "—"
          )}
        </td>
        <td>
          <select
            aria-label={`Stage for ${job.title}`}
            value={stageOf(job)}
            onChange={(event) =>
              onStatusChange?.(job._id, event.target.value)
            }
          >
            {STAGE_OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </td>
        <td>
          {doneMarked || !["saved", "ready"].includes(stageOf(job)) ? (
            <span className="status-pill status-done">Done</span>
          ) : (
            "—"
          )}
        </td>
        <td>{formatDate(job.appliedAt)}</td>
        <td>{job.deadline || "—"}</td>
        <td>
          {job.url ? (
            <a
              href={job.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open ${job.title} listing`}
            >
              <ExternalLink size={15} aria-hidden="true" />
            </a>
          ) : (
            "—"
          )}
        </td>
      </tr>
      {expanded && (
        <tr className="app-detail-row">
          <td colSpan={showTrack ? 10 : 11}>
            <SavedJobCard
              job={job}
              track={track}
              resumeText={resumeText}
              skillText={skillText}
              request={request}
              onStatusChange={onStatusChange}
              onInterviewsChange={onInterviewsChange}
              onWriteCoverLetter={onWriteCoverLetter}
              onWriteResume={onWriteResume}
              onEditSkills={onEditSkills}
              onResearchCompany={onResearchCompany}
              onError={onError}
            />
          </td>
        </tr>
      )}
    </>
  );
} // end ApplicationRows
