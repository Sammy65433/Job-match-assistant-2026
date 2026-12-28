import { useState } from "react";
import { Building2, FileText, PenLine } from "lucide-react";

import { fitForScore, formatScore, parseSkills } from "../tracks.js";
import FitExplainer from "./FitExplainer.jsx";
import InterviewRounds from "./InterviewRounds.jsx";
import JobInsights from "./JobInsights.jsx";
import JobComparison from "./JobComparison.jsx";
import JobPayDetails from "./JobPayDetails.jsx";
import JobQualifications from "./JobQualifications.jsx";
import ResumeJobCheck from "../ResumeJobCheck.jsx";
import { descriptionText } from "../descriptionText.js";
import { roundsForJob } from "../interviews.js";

const STATUS_LABELS = {
  saved: "Saved",
  ready: "Ready to apply",
  applied: "Applied (marked by me)",
  interview: "Interview",
  closed: "Closed",
  rejected: "Rejected"
};

function toDateInputValue(value) {
  if (!value) return "";

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) return "";

  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
} // end toDateInputValue

function deadlineDisplay(value) {
  if (!value) return "Not set";

  const time = Date.parse(value);

  return Number.isFinite(time)
    ? new Date(time).toLocaleDateString([], { dateStyle: "medium" })
    : value;
} // end deadlineDisplay

export default function SavedJobCard({
  job,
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
  onError
}) {
  const text = descriptionText(job.description);
  const rounds = roundsForJob(job);
  const [scoreResult, setScoreResult] = useState(null);
  const [scoring, setScoring] = useState(false);
  const [scoreError, setScoreError] = useState("");

  async function getMatchScore() {
    setScoring(true);
    setScoreError("");
    setScoreResult(null);

    try {
      const data = await request("/api/matches/rescore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          track,
          skills: parseSkills(skillText),
          title: String(job.title || "").slice(0, 150),
          description: text.slice(0, 10000)
        })
      });
      setScoreResult(data);
    } catch (err) {
      setScoreError(err.message);
    } finally {
      setScoring(false);
    }
  } // end getMatchScore

  const scoreFit =
    scoreResult && typeof scoreResult.matchScore === "number"
      ? fitForScore(scoreResult.matchScore)
      : null;

  const storedFit =
    typeof job.matchScore === "number" ? fitForScore(job.matchScore) : null;

  return (
    <article className="job" id={`saved-job-${job._id}`}>
      <h3>
        {job.title} · {job.company}
      </h3>

      {job.description && (
        <>
          <p>
            {text.slice(0, 180)}
            {text.length > 180 ? "…" : ""}
          </p>
          <details>
            <summary>View job description</summary>
            <p style={{ whiteSpace: "pre-line" }}>{text}</p>
          </details>
        </>
      )}

      <p>
        <strong>Required:</strong>{" "}
        {job.requiredSkills?.length
          ? job.requiredSkills.join(", ")
          : "Requirements not reviewed"}
      </p>

      {job.summary && (
        <p className="fit-note">
          <strong>Summary:</strong> {job.summary}
        </p>
      )}

      {job.salary && <p className="job-salary">{job.salary}</p>}

      <JobPayDetails job={job} />

      {storedFit && (
        <p className="fit-note">
          Score when saved: <strong>{formatScore(job.matchScore)}/10</strong>
          {` — ${storedFit.label}`}. Meets:{" "}
          {job.matchedSkills?.join(", ") || "none"} · Missing:{" "}
          {job.missingSkills?.join(", ") || "none"}.
        </p>
      )}

      <JobQualifications
        matchedSkills={job.matchedSkills}
        missingSkills={job.missingSkills}
        onEditSkills={onEditSkills}
      />

      <JobComparison job={job} mode="" />

      <fieldset>
        <legend>Application status</legend>
        {Object.entries(STATUS_LABELS).map(([value, label]) => (
          <label key={value} style={{ display: "block" }}>
            <input
              type="radio"
              name={`status-${job._id}`}
              value={value}
              checked={(job.status || "saved") === value}
              onChange={() => onStatusChange(job._id, value)}
            />{" "}
            {label}
          </label>
        ))}
      </fieldset>

      {(job.status === "interview" || rounds.length > 0) && (
        <InterviewRounds
          job={job}
          onChange={(interviews) =>
            onInterviewsChange(job._id, interviews)
          }
          onError={onError}
        />
      )}

      {job.status !== "saved" && job.status !== "ready" && (
        <>
          <label htmlFor={`applied-${job._id}`}>Date applied</label>
          <div className="interview-picker">
            <input
              id={`applied-${job._id}`}
              key={job.appliedAt || "no-applied-date"}
              type="date"
              defaultValue={toDateInputValue(job.appliedAt)}
            />
            <button
              type="button"
              onClick={() => {
                const value = document.getElementById(
                  `applied-${job._id}`
                )?.value;

                if (!value) {
                  onError("Choose the date you applied.");
                  return;
                }

                void onStatusChange(job._id, job.status, {
                  appliedAt: new Date(`${value}T00:00:00`).toISOString()
                });
              }}
            >
              Save applied date
            </button>
            <button
              type="button"
              onClick={() =>
                void onStatusChange(job._id, job.status, {
                  appliedAt: new Date().toISOString()
                })
              }
            >
              Today
            </button>
            {job.appliedAt && (
              <button
                type="button"
                onClick={() =>
                  void onStatusChange(job._id, job.status, {
                    appliedAt: null
                  })
                }
              >
                Clear date
              </button>
            )}
          </div>
        </>
      )}

      {job.appliedAt && (
        <p>
          Applied on{" "}
          {new Date(job.appliedAt).toLocaleDateString([], {
            dateStyle: "medium"
          })}
        </p>
      )}

      <p>
        Application deadline: <strong>{deadlineDisplay(job.deadline)}</strong>
      </p>
      <label htmlFor={`deadline-${job._id}`}>Set application deadline</label>
      <div className="interview-picker">
        <input
          id={`deadline-${job._id}`}
          key={job.deadline || "no-deadline"}
          type="date"
          defaultValue={toDateInputValue(job.deadline)}
        />
        <button
          type="button"
          onClick={() => {
            const value = document.getElementById(
              `deadline-${job._id}`
            )?.value;

            void onStatusChange(job._id, job.status || "saved", {
              deadline: value
                ? new Date(`${value}T00:00:00`).toISOString()
                : ""
            });
          }}
        >
          Save deadline
        </button>
        {job.deadline && (
          <button
            type="button"
            onClick={() =>
              void onStatusChange(job._id, job.status || "saved", {
                deadline: ""
              })
            }
          >
            Clear deadline
          </button>
        )}
      </div>

      <ResumeJobCheck
        job={job}
        resumeText={resumeText}
        skillText={skillText}
        request={request}
      />

      {scoreError && (
        <p role="alert" className="error">
          {scoreError}
        </p>
      )}
      {scoreResult &&
        (typeof scoreResult.matchScore === "number" ? (
          <p className="fit-note">
            With your skills: <strong>{formatScore(scoreResult.matchScore)}/10</strong>
            {scoreFit ? ` — ${scoreFit.label}` : ""}. Meets:{" "}
            {scoreResult.matchedSkills.join(", ") || "none"} · Missing:{" "}
            {scoreResult.missingSkills.join(", ") || "none"}. Screening estimate
            from the saved description.
          </p>
        ) : (
          <p className="fit-note">
            Still not enough recognized skill phrases in the saved description.
          </p>
        ))}

      <FitExplainer
        track={track}
        title={job.title}
        company={job.company || "Company not listed"}
        description={text}
        resumeText={resumeText}
        skillText={skillText}
        matchScore={null}
        matchedSkills={[]}
        missingSkills={job.requiredSkills || []}
        request={request}
      />

      <JobInsights
        job={job}
        track={track}
        resumeText={resumeText}
        request={request}
      />

      <div className="cover-actions">
        <details className="tool-menu">
          <summary className="secondary">Tools</summary>
          <div className="tool-menu-items">
            <button
              type="button"
              className="secondary"
              onClick={getMatchScore}
              disabled={scoring || !text.trim()}
            >
              {scoring ? "Scoring..." : "Get match score"}
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => onWriteCoverLetter(job)}
            >
              <PenLine size={17} aria-hidden="true" />
              Write cover letter
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => onWriteResume?.(job)}
            >
              <FileText size={17} aria-hidden="true" />
              Tailor resume
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => onResearchCompany?.(job)}
            >
              <Building2 size={17} aria-hidden="true" />
              Company info
            </button>
          </div>
        </details>
      </div>

      {job.url && (
        <p>
          <a href={job.url} target="_blank" rel="noopener noreferrer">
            Open application on {job.source || "source site"}
          </a>
        </p>
      )}

      {job.status !== "applied" && (
        <button type="button" onClick={() => onStatusChange(job._id, "applied")}>
          Mark applied
        </button>
      )}
    </article>
  );
}
