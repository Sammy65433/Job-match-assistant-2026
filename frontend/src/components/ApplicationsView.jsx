import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, ClipboardList, ExternalLink } from "lucide-react";

import SavedJobCard from "./SavedJobCard.jsx";
import { TRACKS } from "../tracks.js";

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
  onError,
  doneKeys
}) {
  const [stageFilter, setStageFilter] = useState("all");
  const [expandedId, setExpandedId] = useState(null);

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

      {loading && <p>Loading applications...</p>}

      {!loading && !error && savedJobs.length === 0 && (
        <p>
          No applications yet. Save a listing or mark one done and it will show
          up here.
        </p>
      )}

      {savedJobs.length > 0 && (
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
  onError,
  onToggle,
  doneMarked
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
        <td>{job.source || "—"}</td>
        <td className="app-pay">{job.salary || "—"}</td>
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
          <td colSpan={10}>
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
              onError={onError}
            />
          </td>
        </tr>
      )}
    </>
  );
} // end ApplicationRows
