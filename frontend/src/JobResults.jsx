import { Fragment, useState } from "react";
import {
  BellRing,
  BriefcaseBusiness,
  Building2,
  DollarSign,
  ExternalLink,
  MapPin,
  SearchCheck
} from "lucide-react";
import SaveListingButton from "./SaveListingButton.jsx";
import FitExplainer from "./components/FitExplainer.jsx";
import { descriptionText } from "./descriptionText.js";
import { jobLogo } from "./favicon.js";
import { listingDoneKey, postedDateInfo } from "./listingKeys.js";
import {
  fitForScore,
  formatScore,
  INDUSTRIES,
  MATCH_ALERT_THRESHOLD,
  MODES
} from "./tracks.js";

const LOCATION_LABELS = {
  "us-mentioned": "USA mentioned, eligibility unverified",
  "canada-mentioned": "Canada mentioned, US eligibility unverified",
  "verify-location": "Location eligibility needs review"
};

const SOURCE_URLS = {
  Remotive: "https://remotive.com",
  RemoteOK: "https://remoteok.com",
  "Hacker News": "https://news.ycombinator.com",
  Jobicy: "https://jobicy.com",
  Himalayas: "https://himalayas.app",
  "The Muse": "https://www.themuse.com",
  Adzuna: "https://www.adzuna.com",
  Jooble: "https://jooble.org",
  Greenhouse: "https://www.greenhouse.com",
  Lever: "https://www.lever.co",
  Ashby: "https://www.ashbyhq.com",
  SmartRecruiters: "https://www.smartrecruiters.com",
  Workable: "https://www.workable.com",
  Arbeitnow: "https://www.arbeitnow.com",
  RemoShift: "https://remoshift.com",
  "RemoteJobs.org": "https://remotejobs.org",
  "We Work Remotely": "https://weworkremotely.com",
  JSearch: "https://jsearch.com",
  Careerjet: "https://www.careerjet.com",
  USAJOBS: "https://www.usajobs.gov",
  Reed: "https://www.reed.co.uk",
  Findwork: "https://findwork.dev"
};

const AUDIO_GROUPS = [
  { id: "likely-related", title: "Likely related to audio production" },
  { id: "review", title: "Audio-related, review full listing" },
  { id: "other", title: "Other search results" }
];

function hasScore(job) {
  return typeof job.matchScore === "number";
} // end hasScore

function byScore(list) {
  return [...list].sort(
    (a, b) => (b.matchScore ?? -1) - (a.matchScore ?? -1)
  );
} // end byScore

function MatchLine({ job }) {
  if (!hasScore(job)) {
    return (
      <p>
        Not rated — fewer than 3 recognized skill phrases in the available
        listing text. Open the listing to review requirements.
      </p>
    );
  } // end if no score

  const fit = fitForScore(job.matchScore);

  if (!fit) {
    return (
      <p>
        Not rated — fewer than 3 recognized skill phrases in the available
        listing text. Open the listing to review requirements.
      </p>
    );
  } // end if score out of range

  return (
    <>
      <div className={`fit-card fit-${fit.tone}`}>
        <div className="fit-score-row">
          <span className="fit-score">{formatScore(job.matchScore)}</span>
          <span className="fit-scale">/ 10</span>
        </div>
        <div>
          <strong className="fit-label">
            {job.matchScore >= MATCH_ALERT_THRESHOLD && (
              <BellRing size={14} aria-hidden="true" />
            )}
            {fit.label}
          </strong>
          <p className="fit-tagline">{fit.tagline}</p>
        </div>
      </div>
      {job.missingSkills?.length > 0 && (
        <p>Listing mentions, not in your skills: {job.missingSkills.join(", ")}</p>
      )}

      {typeof job.requiredTotal === "number" && job.requiredTotal > 0 && (
        <p>
          Required skills matched: {job.requiredMatched ?? "?"} of{" "}
          {job.requiredTotal}
          {typeof job.preferredTotal === "number" && job.preferredTotal > 0
            ? ` · preferred: ${job.preferredMatched ?? "?"} of ${job.preferredTotal}`
            : ""}
        </p>
      )}
    </>
  );
} // end MatchLine

function JobCard({
  job,
  track,
  onSave,
  onApply,
  doneReasonsByListing,
  manualDoneIds,
  canMarkDone,
  onToggleDone,
  onShowSimilar,
  resumeText,
  skillText,
  request
}) {
  const key = listingDoneKey(job);
  const postInfo = postedDateInfo(job);
  const doneReasons = doneReasonsByListing?.get(key) || [];
  const isDone = doneReasons.length > 0;
  const manuallyDone = manualDoneIds?.has(key) ?? false;

  return (
    <article className={`job${isDone ? " job-done" : ""}`}>
      {isDone && (
        <p className="done-badge">
          ✓ Already worked on — {doneReasons.join(" · ")}
        </p>
      )}

      {postInfo.isNew && (
        <p className="new-badge">New · {postInfo.label}</p>
      )}

      {!postInfo.isNew && postInfo.label && (
        <p className="posted-date">{postInfo.label}</p>
      )}

      <h3>
        {jobLogo(job) && (
          <img
            src={jobLogo(job)}
            alt=""
            className="company-logo"
            loading="lazy"
          />
        )}
        <BriefcaseBusiness size={18} aria-hidden="true" />
        {job.title} · {job.company || "Company not listed"}
      </h3>

      <p>
        <MapPin size={16} aria-hidden="true" />
        {job.location || "Location not specified"}
      </p>

      {job.salary && (
        <p>
          <DollarSign size={16} aria-hidden="true" />
          <strong>Salary:</strong> {job.salary}
        </p>
      )}

      {job.workMode && (
        <p>
          <strong>Work type:</strong> {MODES[job.workMode] || job.workMode}
        </p>
      )}

      {job.level === "entry-level" && (
        <p>
          <strong>Level:</strong> New grad / junior / intern
        </p>
      )}

      {Array.isArray(job.industries) && job.industries.length > 0 && (
        <p>
          <Building2 size={16} aria-hidden="true" />
          <strong>Industry:</strong>{" "}
          {job.industries.map((key) => INDUSTRIES[key] || key).join(", ")}
        </p>
      )}

      {job.locationGroup && (
        <p>
          <MapPin size={16} aria-hidden="true" />
          <strong>Location check:</strong>{" "}
          {LOCATION_LABELS[job.locationGroup] || "Review full listing"}
        </p>
      )}

      {job.reason && <p>{job.reason}</p>}
      {job.relevance && job.description && <p>{job.description}</p>}

      <MatchLine job={job} />

      <FitExplainer
        track={track}
        title={job.title}
        company={job.company || "Company not listed"}
        description={descriptionText(job.description || "")}
        resumeText={resumeText}
        skillText={skillText}
        matchScore={typeof job.matchScore === "number" ? job.matchScore : null}
        matchedSkills={job.matchedSkills || []}
        missingSkills={job.missingSkills || []}
        requiredMatched={job.requiredMatched ?? null}
        requiredTotal={job.requiredTotal ?? null}
        preferredMatched={job.preferredMatched ?? null}
        preferredTotal={job.preferredTotal ?? null}
        industries={job.industries || []}
        level={job.level || ""}
        workMode={job.workMode || ""}
        request={request}
      />

      <p>
        Source: {job.source} ·{" "}
        <a href={job.url} target="_blank" rel="noopener noreferrer">
          View job on {job.source}
          <ExternalLink size={15} aria-hidden="true" />
        </a>
      </p>

      <div className="job-actions">
        <SaveListingButton
          job={job}
          track={track}
          onSave={onSave}
          onApply={onApply}
        />
        <button
          type="button"
          className="secondary"
          onClick={() => onToggleDone?.(job)}
          disabled={!canMarkDone}
          title={canMarkDone ? "" : "Sign in to save this marker"}
        >
          {manuallyDone ? "Undo done" : "Mark done"}
        </button>
        <button
          type="button"
          className="secondary"
          onClick={() => onShowSimilar?.(job)}
        >
          Similar jobs
        </button>
      </div>
    </article>
  );
} // end JobCard

export default function JobResults({
  track,
  mode,
  jobs,
  warnings,
  loading,
  error,
  searched,
  updatedAt = null,
  refreshHours = null,
  doneReasonsByListing,
  manualDoneIds,
  canMarkDone,
  onToggleDone,
  onShowSimilar,
  onSave,
  onApply,
  resumeText = "",
  skillText = "",
  request
}) {
  const [newOnly, setNewOnly] = useState(false);
  const recentJobs = jobs.filter((job) => postedDateInfo(job).isNew);
  const visibleJobs = newOnly ? recentJobs : jobs;

  const strongMatches = byScore(
    visibleJobs.filter(
      (job) => hasScore(job) && job.matchScore >= MATCH_ALERT_THRESHOLD
    )
  );

  const sections =
    track === "audio"
      ? AUDIO_GROUPS.map((group) => ({
          id: group.id,
          title: group.title,
          note: "",
          jobs: visibleJobs.filter((job) => job.relevance === group.id)
        }))
      : [
          {
            id: "entry",
            title: "Explicitly entry-level titles",
            note: "These listings explicitly mention junior, entry-level, associate, graduate, new grad, early career, intern, or apprentice. Check the full listing.",
            jobs: visibleJobs.filter(
              (job) => job.levelGroup === "explicit-entry-level"
            )
          },
          {
            id: "unspecified",
            title: "Level unspecified",
            note: "These titles do not specify a level and may still require substantial experience.",
            jobs: visibleJobs.filter(
              (job) => job.levelGroup !== "explicit-entry-level"
            )
          }
        ];

  return (
    <section aria-label="Job listings">
      <h2>
        <SearchCheck size={22} aria-hidden="true" />
        {MODES[mode]} jobs
      </h2>
      <p>
        Job-title and text screening only. The fit score runs from 1.0 to 10.0
        and is the share of skills named in the listing text that are also in
        your skill list. Many sources show only a short preview, so it is an
        estimate, not proof you qualify. Open each listing to review
        requirements, location, and whether it is still available.
      </p>

      <p className="refresh-note">
        {updatedAt
          ? `Listings refreshed ${new Date(updatedAt).toLocaleString([], {
              dateStyle: "medium",
              timeStyle: "short"
            })}.`
          : ""}{" "}
        Listings refresh{" "}
        {refreshHours ? `every ${refreshHours} hours` : "automatically"}.
      </p>

      {jobs.length > 0 && (
        <div className="freshness-bar">
          <p role="status">
            {recentJobs.length} listing
            {recentJobs.length === 1 ? "" : "s"} posted in the last 7 days.
            Undated listings are not labeled.
          </p>
          <button
            type="button"
            aria-pressed={newOnly}
            onClick={() => setNewOnly((current) => !current)}
          >
            {newOnly ? "Show all listings" : "Show new only"}
          </button>
        </div>
      )}

      {loading && <p role="status">Loading jobs...</p>}

      {error && <p role="alert" className="error">{error}</p>}

      {warnings.length > 0 && (
        <p role="status">
          Some sources could not be loaded: {warnings.join(" · ")}
        </p>
      )}

      {strongMatches.length > 0 && (
        <p role="status">
          <BellRing size={16} aria-hidden="true" />
          {strongMatches.length} listing
          {strongMatches.length === 1 ? "" : "s"} at or above{" "}
          {formatScore(MATCH_ALERT_THRESHOLD)}/10 fit. Top:{" "}
          {strongMatches[0].title}
          {" · "}
          {strongMatches[0].company || "Company not listed"} (
          {formatScore(strongMatches[0].matchScore)}/10)
        </p>
      )}

      {searched && !loading && !error && jobs.length === 0 && (
        <p>No listings matched in the current results.</p>
      )}

      {newOnly && visibleJobs.length === 0 && (
        <p>No dated listings were posted in the last 7 days.</p>
      )}

      {sections.map(
        (section) =>
          section.jobs.length > 0 && (
            <Fragment key={section.id}>
              <h3 className="group-title">{section.title}</h3>
              {section.note && <p>{section.note}</p>}
              {byScore(section.jobs).map((job) => (
                <JobCard
                  key={job.id}
                  job={job}
                  track={track}
                  doneReasonsByListing={doneReasonsByListing}
                  manualDoneIds={manualDoneIds}
                  canMarkDone={canMarkDone}
                  onToggleDone={onToggleDone}
                  onShowSimilar={onShowSimilar}
                  onSave={onSave}
                  onApply={onApply}
                  resumeText={resumeText}
                  skillText={skillText}
                  request={request}
                />
              ))}
            </Fragment>
          )
      )}

      {jobs.length > 0 && (
        <p>
          Sources:{" "}
          {[...new Set(jobs.map((job) => job.source))]
            .filter(Boolean)
            .map((source, index) => (
              <span key={source}>
                {index > 0 ? ", " : ""}
                {SOURCE_URLS[source] ? (
                  <a
                    href={SOURCE_URLS[source]}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {source}
                  </a>
                ) : (
                  source
                )}
              </span>
            ))}
          .
        </p>
      )}
    </section>
  );
} // end JobResults
