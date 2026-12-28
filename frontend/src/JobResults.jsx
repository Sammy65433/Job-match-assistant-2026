import { useEffect, useRef, useState } from "react";
import {
  BellRing,
  BriefcaseBusiness,
  Building2,
  DollarSign,
  ExternalLink,
  FileText,
  MapPin,
  PenLine,
  SearchCheck
} from "lucide-react";
import SaveListingButton from "./SaveListingButton.jsx";
import SkipJobControls from "./SkipJobControls.jsx";
import JobLoading from "./components/JobLoading.jsx";
import FitExplainer from "./components/FitExplainer.jsx";
import PasteScoreBox from "./components/PasteScoreBox.jsx";
import JobInsights from "./components/JobInsights.jsx";
import JobPayDetails from "./components/JobPayDetails.jsx";
import JobQualifications from "./components/JobQualifications.jsx";
import JobFacts from "./components/JobFacts.jsx";
import JobComparison from "./components/JobComparison.jsx";
import {
  employmentTypeLabel,
  seniorityLabel,
  workModeLabel
} from "./jobFields.js";
import CompanyJobs from "./components/CompanyJobs.jsx";
import { descriptionText } from "./descriptionText.js";
import { jobLogo } from "./favicon.js";
import { jobHighlightKey, listingDoneKey, postedDateInfo } from "./listingKeys.js";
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
  "Working Nomads": "https://www.workingnomads.com",
  Freehire: "https://freehire.me",
  BeBee: "https://bebee.com",
  Teamtailor: "https://www.teamtailor.com",
  Recruitee: "https://recruitee.com",
  JSearch: "https://jsearch.com",
  Careerjet: "https://www.careerjet.com",
  USAJOBS: "https://www.usajobs.gov",
  Reed: "https://www.reed.co.uk",
  Findwork: "https://findwork.dev"
};

const ATS_SOURCES = new Set([
  "Greenhouse",
  "Lever",
  "Ashby",
  "SmartRecruiters",
  "Workable",
  "Teamtailor",
  "Recruitee"
]);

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

function ageLabel(value) {
  const raw = value?.postedAt || value?.publishedAt || value?.postedDate || value?.publicationDate || value?.date || value?.createdAt;
  if (!raw) return "";
  const time = Date.parse(raw);
  if (!Number.isFinite(time)) return "";
  const days = Math.max(0, Math.floor((Date.now() - time) / 86400000));
  if (days === 0) return "Today";
  if (days === 1) return "1d ago";
  if (days < 30) return `${days}d ago`;
  return "";
} // end ageLabel

function companyInitial(name) {
  const text = String(name || "").trim();
  return text ? text[0].toUpperCase() : "J";
} // end companyInitial

function skillPreview(items, max = 6) {
  const list = Array.isArray(items) ? items.filter(Boolean) : [];
  return {
    shown: list.slice(0, max),
    extra: Math.max(0, list.length - max),
    total: list.length
  };
} // end skillPreview

function MatchChip({ skill, tone, onToggleSkill }) {
  if (typeof onToggleSkill === "function") {
    return (
      <button
        type="button"
        className={`skill-chip ${tone} qual-chip`}
        onClick={() => onToggleSkill(skill, tone === "meets")}
        title={
          tone === "meets"
            ? "On your profile — click to remove it"
            : "Not on your profile — click to add it"
        }
      >
        {tone === "meets" ? "✓ " : "+ "}
        {skill}
      </button>
    );
  } // end if interactive

  return <span className={`skill-chip ${tone}`}>{skill}</span>;
} // end MatchChip

function MatchLine({ job, onToggleSkill }) {
  const matched = skillPreview(job.matchedSkills, 6);
  const missing = skillPreview(job.missingSkills, 6);

  if (!hasScore(job)) {
    return (
      <div className="match-panel not-rated" aria-label="Match score not rated">
        <div className="match-score-block">
          <p className="match-score-label">Job match</p>
          <div className="match-score-value">
            <span className="score">NR</span>
          </div>
          <p className="match-tier">Not rated</p>
        </div>
        <div className="match-details">
          <p className="match-tagline">Not enough recognized skill evidence in this listing to score honestly.</p>
          <p className="fit-note">
            Fewer than 3 recognized skill phrases were found in the available listing text.
          </p>
        </div>
      </div>
    );
  } // end if no score

  const fit = fitForScore(job.matchScore);

  if (!fit) {
    return (
      <div className="match-panel not-rated" aria-label="Match score not rated">
        <div className="match-score-block">
          <p className="match-score-label">Job match</p>
          <div className="match-score-value">
            <span className="score">NR</span>
          </div>
          <p className="match-tier">Not rated</p>
        </div>
        <div className="match-details">
          <p className="fit-note">
            Not rated — fewer than 3 recognized skill phrases in the available listing text.
          </p>
        </div>
      </div>
    );
  } // end if score out of range

  return (
    <div className={`match-panel fit-${fit.tone}`} aria-label="Job match score">
      <div className="match-score-block">
        <p className="match-score-label">Job match</p>
        <div className="match-score-value">
          <span className="score">{formatScore(job.matchScore)}</span>
          <span className="outof">/10</span>
        </div>
        <p className="match-tier">
          {job.matchScore >= MATCH_ALERT_THRESHOLD && <BellRing size={13} aria-hidden="true" />}
          {fit.label}
        </p>
      </div>

      <div className="match-details">
        <p className="match-tagline">{fit.tagline}</p>

        <div className="match-skill-grid">
          <div className="match-skill-group">
            <p className="match-skill-head meets">
              <span className="match-skill-dot" aria-hidden="true" />
              Meets {matched.total} skill{matched.total === 1 ? "" : "s"}
            </p>
            {matched.total > 0 ? (
              <div className="skill-chips">
                {matched.shown.map((skill) => (
                  <MatchChip key={skill} skill={skill} tone="meets" onToggleSkill={onToggleSkill} />
                ))}
                {matched.extra > 0 && <span className="skill-chip more">+{matched.extra} more</span>}
              </div>
            ) : (
              <p className="fit-note">No matched skill keywords found in the visible listing text.</p>
            )}
          </div>

          <div className="match-skill-group">
            <p className="match-skill-head missing">
              <span className="match-skill-dot" aria-hidden="true" />
              Missing {missing.total} skill{missing.total === 1 ? "" : "s"}
            </p>
            {missing.total > 0 ? (
              <div className="skill-chips">
                {missing.shown.map((skill) => (
                  <MatchChip key={skill} skill={skill} tone="missing" onToggleSkill={onToggleSkill} />
                ))}
                {missing.extra > 0 && <span className="skill-chip more">+{missing.extra} more</span>}
              </div>
            ) : (
              <p className="fit-note">No missing tracked skills detected from the visible listing text.</p>
            )}
          </div>
        </div>

        {typeof job.requiredTotal === "number" && job.requiredTotal > 0 && (
          <p className="fit-note match-breakdown">
            Required: {job.requiredMatched ?? "?"}/{job.requiredTotal} matched
            {typeof job.preferredTotal === "number" && job.preferredTotal > 0
              ? ` · Preferred: ${job.preferredMatched ?? "?"}/${job.preferredTotal} matched`
              : ""}
          </p>
        )}
      </div>
    </div>
  );
} // end MatchLine

function JobCard({
  job,
  track,
  onSave,
  onApply,
  doneReasonsByListing,
  manualDoneIds,
  offlineIds,
  skipRecords,
  canMarkDone,
  onToggleDone,
  onToggleOffline,
  onSkipJob,
  onShowSimilar,
  onJobScored,
  onWriteCoverLetter,
  onWriteResume,
  onEditSkills,
  onResearchCompany,
  onToggleSkill,
  onMarkViewed,
  mode = "",
  yearsText = "",
  resumeText,
  skillText,
  request,
  forceExpanded = false
}) {
  const key = listingDoneKey(job);
  const postInfo = postedDateInfo(job);
  const age = ageLabel(job);
  const doneReasons = doneReasonsByListing?.get(key) || [];
  const isDone = doneReasons.length > 0;
  const manuallyDone = manualDoneIds?.has(key) ?? false;
  const isOffline = offlineIds?.has(key) ?? false;
  const skipReason = skipRecords?.[key] || "";
  const logo = jobLogo(job);
  const [expanded, setExpanded] = useState(false);
  const lookedAt = isOffline || Boolean(skipReason);
  const marked = isDone || lookedAt;

  if (marked && !expanded && !forceExpanded) {
    return (
      <article
        className={`job job-compact${isOffline ? " job-offline" : ""}`}
      >
        {isOffline && <p className="offline-badge">✕ Offline</p>}
        {skipReason && (
          <p className="skip-badge">Not applying — {skipReason}</p>
        )}
        {isDone && (
          <p className="done-badge">
            ✓ Already worked on — {doneReasons.join(" · ")}
          </p>
        )}
        <div className="job-compact-row">
          <div className="job-brand" aria-hidden="true">
            {logo ? (
              <img src={logo} alt="" className="company-logo" loading="lazy" />
            ) : (
              <span className="company-initial">
                {companyInitial(job.company)}
              </span>
            )}
          </div>
          <div className="job-compact-main">
            <strong className="job-compact-title">{job.title}</strong>
            <span className="job-compact-sub">
              {job.company || "Company not listed"} · {job.source}
              {postInfo.label ? ` · ${postInfo.label}` : ""}
            </span>
          </div>
          <div className="job-compact-actions">
            {job.url && (
              <a
                className="apply-link"
                href={job.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onMarkViewed?.(job)}
              >
                Apply
              </a>
            )}
            {manuallyDone && (
              <button
                type="button"
                className="secondary"
                onClick={() => onToggleDone?.(job)}
              >
                Undo done
              </button>
            )}
            {isOffline && (
              <button
                type="button"
                className="secondary"
                onClick={() => onToggleOffline?.(job)}
              >
                Undo offline
              </button>
            )}
            <SkipJobControls
              job={job}
              reason={skipReason}
              canMarkDone={canMarkDone}
              onSkipJob={onSkipJob}
            />
            <button
              type="button"
              className="secondary"
              onClick={() => setExpanded(true)}
            >
              Details
            </button>
          </div>
        </div>
      </article>
    );
  } // end compact marked card

  return (
    <article
      className={`job${isDone ? " job-done" : ""}${isOffline ? " job-offline" : ""}`}
    >
      {isOffline && <p className="offline-badge">✕ Offline</p>}
      {skipReason && (
        <p className="skip-badge">Not applying — {skipReason}</p>
      )}
      {isDone && (
        <p className="done-badge">
          ✓ Already worked on — {doneReasons.join(" · ")}
        </p>
      )}

      <div className="job-card-top">
        <div className="job-brand" aria-hidden="true">
          {logo ? (
            <img src={logo} alt="" className="company-logo" loading="lazy" />
          ) : (
            <span className="company-initial">{companyInitial(job.company)}</span>
          )}
        </div>

        <div className="job-main">
          <div className="job-badges">
            {postInfo.isNew && !lookedAt && !isDone && <span className="new-badge">New!</span>}
            {lookedAt && <span className="job-pill looked-at">Looked at</span>}
            {job.workMode && <span className="job-pill">{MODES[job.workMode] || job.workMode}</span>}
            {job.source && <span className="job-pill muted">{job.source}</span>}
          </div>

          <h3 className="job-title">{job.title}</h3>
          <p className="job-company">{job.company || "Company not listed"}</p>

          <div className="job-meta">
            <span>
              <MapPin size={15} aria-hidden="true" />
              {job.location || "Location not specified"}
            </span>
            {(age || postInfo.label) && <span>{age || postInfo.label}</span>}
          </div>

          {job.salary && <p className="job-salary">{job.salary}</p>}

          <JobPayDetails job={job} />

          {job.level === "entry-level" && <p className="job-level">New grad / junior / intern</p>}

          {Array.isArray(job.industries) && job.industries.length > 0 && (
            <p className="job-submeta">
              <Building2 size={15} aria-hidden="true" />
              {job.industries.map((item) => INDUSTRIES[item] || item).join(", ")}
            </p>
          )}

          {job.locationGroup && (
            <p className="job-submeta">
              Location check: {LOCATION_LABELS[job.locationGroup] || "Review full listing"}
            </p>
          )}
        </div>

        <div className="job-cta">
          {job.url ? (
            <a
              className="apply-link"
              href={job.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onMarkViewed?.(job)}
            >
              Apply <ExternalLink size={15} aria-hidden="true" />
            </a>
          ) : (
            <span className="job-pill muted">No link</span>
          )}
        </div>
      </div>

      {job.reason && <p className="fit-note">{job.reason}</p>}
      {job.relevance && job.description && <p className="fit-note">{job.description}</p>}

      <JobFacts job={job} mode={mode} />

      <MatchLine job={job} onToggleSkill={onToggleSkill} />

      <JobQualifications
        matchedSkills={job.matchedSkills}
        missingSkills={job.missingSkills}
        onEditSkills={onEditSkills}
        onToggleSkill={onToggleSkill}
      />

      <JobComparison job={job} mode={mode} />

      {typeof job.experienceRequired === "number" && (
        <p className="fit-note">
          Experience asked: ~{job.experienceRequired}+ years
          {typeof job.experienceYears === "number" &&
            ` · You listed ${job.experienceYears} year${job.experienceYears === 1 ? "" : "s"}`}
          {typeof job.experienceYears === "number" &&
            job.experienceYears < job.experienceRequired &&
            " — below the ask"}
        </p>
      )}

      {!hasScore(job) && (
        <PasteScoreBox
          track={track}
          title={job.title}
          skillText={skillText}
          yearsText={yearsText}
          request={request}
          onScored={(result) => onJobScored?.(job, result)}
        />
      )}

      {job.description && (
        <details className="job-description">
          <summary>Job description</summary>
          <p>{descriptionText(job.description)}</p>
        </details>
      )}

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

      <JobInsights
        job={job}
        track={track}
        resumeText={resumeText}
        request={request}
      />

      {marked && (
        <button
          type="button"
          className="secondary"
          onClick={() => setExpanded(false)}
        >
          Collapse
        </button>
      )}

      <CompanyJobs job={job} request={request} />

      <div className="job-actions">
        <SkipJobControls
          job={job}
          reason={skipReason}
          canMarkDone={canMarkDone}
          onSkipJob={onSkipJob}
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
          onClick={() => onToggleOffline?.(job)}
          disabled={!canMarkDone}
          title={
            canMarkDone
              ? "Mark this listing as taken offline"
              : "Sign in to save this marker"
          }
        >
          {isOffline ? "Undo offline" : "Mark offline"}
        </button>
        <SaveListingButton
          job={job}
          track={track}
          onSave={onSave}
          onApply={onApply}
        />
        <details className="tool-menu">
          <summary className="secondary">Tools</summary>
          <div className="tool-menu-items">
            <button
              type="button"
              className="secondary"
              onClick={() => onShowSimilar?.(job)}
            >
              Similar jobs
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => onResearchCompany?.(job)}
            >
              <Building2 size={15} aria-hidden="true" />
              Company info
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => onWriteCoverLetter?.(job)}
            >
              <PenLine size={15} aria-hidden="true" />
              Cover letter
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => onWriteResume?.(job)}
            >
              <FileText size={15} aria-hidden="true" />
              Tailor resume
            </button>
          </div>
        </details>
      </div>
    </article>
  );
} // end JobCard

function jobStatus(job, doneReasonsByListing, manualDoneIds, offlineIds, skipRecords, viewedIds) {
  const key = listingDoneKey(job);
  const doneReasons = doneReasonsByListing?.get(key) || [];
  const isDone = doneReasons.length > 0;
  const isOffline = offlineIds?.has(key) ?? false;
  const skipReason = skipRecords?.[key] || "";
  const viewed = viewedIds?.has(key) ?? false;
  const lookedAt = isOffline || Boolean(skipReason) || viewed;
  const marked = isDone || isOffline || Boolean(skipReason);

  let status = "new";
  let statusLabel = "New";

  if (isDone) {
    status = "done";
    statusLabel = "Done";
  } else if (isOffline) {
    status = "offline";
    statusLabel = "Offline";
  } else if (skipReason) {
    status = "skip";
    statusLabel = "Not applying";
  } else if (lookedAt) {
    status = "looked";
    statusLabel = "Looked at";
  } // end status chain

  return { key, doneReasons, isDone, isOffline, skipReason, viewed, lookedAt, marked, manuallyDone: manualDoneIds?.has(key) ?? false, status, statusLabel };
} // end jobStatus

const SAVED_STAGE_LABELS = {
  saved: "Saved",
  ready: "Ready",
  applied: "Applied",
  interview: "Interview",
  closed: "Closed",
  rejected: "Not selected"
};


function feedSkillChips(skills, tone, limit, onToggleSkill) {
  const list = skillPreview(skills, limit);

  return (
    <>
      {list.shown.map((skill) => (
        <MatchChip
          key={skill}
          skill={skill}
          tone={tone}
          onToggleSkill={onToggleSkill}
        />
      ))}
      {list.extra > 0 && (
        <span className="skill-chip more">+{list.extra} more</span>
      )}
    </>
  );
} // end feedSkillChips

function FeedJobCard(props) {
  const {
    job,
    track,
    mode,
    doneReasonsByListing,
    savedStatusByKey,
    manualDoneIds,
    offlineIds,
    skipRecords,
    viewedIds,
    canMarkDone,
    onMarkViewed,
    onToggleDone,
    onToggleOffline,
    onSkipJob,
    onSave,
    onApply,
    onShowSimilar,
    onJobScored,
    onWriteCoverLetter,
    onWriteResume,
    onEditSkills,
    onResearchCompany,
    onToggleSkill,
    highlighted = false,
    onHighlightDone
  } = props;

  const info = jobStatus(job, doneReasonsByListing, manualDoneIds, offlineIds, skipRecords, viewedIds);
  const savedStage = savedStatusByKey?.get(info.key) || "";
  const postInfo = postedDateInfo(job);
  const age = ageLabel(job);
  const logo = jobLogo(job);
  const [expanded, setExpanded] = useState(highlighted);
  const rowRef = useRef(null);

  useEffect(() => {
    if (highlighted) {
      rowRef.current?.scrollIntoView({ block: "center" });
      setExpanded(true);
      onHighlightDone?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlighted]);

  const matchedTotal = Array.isArray(job.matchedSkills) ? job.matchedSkills.length : 0;
  const missingTotal = Array.isArray(job.missingSkills) ? job.missingSkills.length : 0;
  const modeLabel = workModeLabel(job, mode);
  const typeLabel = employmentTypeLabel(job);
  const levelLabel = seniorityLabel(job);
  const fit = fitForScore(job.matchScore);
  const settled =
    info.isDone || info.isOffline || Boolean(info.skipReason) || info.viewed;

  if (settled && !expanded) {
    return (
      <article
        ref={rowRef}
        className={`feed-card feed-compact-card${info.isDone ? " feed-done" : ""}${info.isOffline || info.skipReason ? " feed-declined" : ""}${info.viewed && !info.isDone && !info.isOffline && !info.skipReason ? " feed-viewed" : ""}`}
      >
        <div className="feed-compact-row">
          <div className="job-brand" aria-hidden="true">
            {logo ? (
              <img src={logo} alt="" className="company-logo" loading="lazy" />
            ) : (
              <span className="company-initial">
                {companyInitial(job.company)}
              </span>
            )}
          </div>
          <div className="feed-compact-main">
            <div className="feed-badges">
              {info.isDone && (
                <span className="job-pill done-pill">✓ Applied / done</span>
              )}
              {info.isOffline && <span className="job-pill">Offline</span>}
              {info.skipReason && (
                <span className="job-pill skip-pill">Not applying</span>
              )}
              {info.viewed && !info.isDone && !info.isOffline && !info.skipReason && (
                <span className="job-pill looked-at">Looked at</span>
              )}
              {savedStage && (
                <span className={`status-pill status-${savedStage}`}>
                  {SAVED_STAGE_LABELS[savedStage] || savedStage}
                </span>
              )}
              {hasScore(job) && fit && (
                <span className={`match-pill match-${fit.tone}`}>
                  {formatScore(job.matchScore)}/10
                </span>
              )}
            </div>
            <h3 className="feed-compact-title">{job.title}</h3>
            <p className="feed-compact-sub">
              {job.company || "Company not listed"}
              {job.source ? ` · ${job.source}` : ""}
              {` · ${job.location || "Location not specified"}`}
              {` · ${levelLabel}`}
              {typeLabel ? ` · ${typeLabel}` : ""}
              {age ? ` · ${age}` : ""}
            </p>
            {info.isOffline && <p className="offline-badge">✕ Offline</p>}
            {info.skipReason && (
              <p className="skip-badge">Not applying — {info.skipReason}</p>
            )}
            {info.isDone && info.doneReasons.length > 0 && (
              <p className="done-badge">
                ✓ Already worked on — {info.doneReasons.join(" · ")}
              </p>
            )}
          </div>
          <div className="feed-compact-actions">
            <button
              type="button"
              className="secondary"
              onClick={() => setExpanded(true)}
            >
              Details
            </button>
            {job.url && (
              <a
                className="apply-link"
                href={job.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onMarkViewed?.(job)}
              >
                View listing
              </a>
            )}
            <SkipJobControls
              job={job}
              reason={info.skipReason}
              canMarkDone={canMarkDone}
              onSkipJob={onSkipJob}
            />
            <button
              type="button"
              className="secondary"
              onClick={() => onToggleDone?.(job)}
              disabled={!canMarkDone}
              title={canMarkDone ? "" : "Sign in to save this marker"}
            >
              {info.manuallyDone ? "Undo done" : "Mark done"}
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => onToggleOffline?.(job)}
              disabled={!canMarkDone}
              title={
                canMarkDone
                  ? "Mark this listing as taken offline"
                  : "Sign in to save this marker"
              }
            >
              {info.isOffline ? "Undo offline" : "Mark offline"}
            </button>
          </div>
        </div>
      </article>
    );
  } // end compact settled card

  return (
    <article
      ref={rowRef}
      className={`feed-card${info.marked ? " feed-marked" : ""}${info.isDone ? " feed-done" : ""}${info.isOffline || info.skipReason ? " feed-declined" : ""}${info.viewed && !info.isDone && !info.isOffline && !info.skipReason ? " feed-viewed" : ""}${highlighted ? " feed-highlight" : ""}`}
    >
      <div className="feed-badges">
        {postInfo.isNew && !info.lookedAt && !info.isDone && (
          <span className="new-badge">New!</span>
        )}
        {info.isDone && <span className="job-pill done-pill">✓ Applied / done</span>}
        {info.isOffline && <span className="job-pill">Offline</span>}
        {info.skipReason && <span className="job-pill skip-pill">Not applying</span>}
        {info.lookedAt && !info.isDone && !info.isOffline && (
          <span className="job-pill looked-at">Looked at</span>
        )}
        {savedStage && (
          <span className={`status-pill status-${savedStage}`}>
            {SAVED_STAGE_LABELS[savedStage] || savedStage}
          </span>
        )}
        {hasScore(job) && fit && (
          <span className={`match-pill match-${fit.tone}`}>
            {formatScore(job.matchScore)}/10
          </span>
        )}
      </div>

      {info.isOffline && <p className="offline-badge">✕ Offline</p>}
      {info.skipReason && (
        <p className="skip-badge">Not applying — {info.skipReason}</p>
      )}

      <div className="feed-head">
        <div className="job-brand" aria-hidden="true">
          {logo ? (
            <img src={logo} alt="" className="company-logo" loading="lazy" />
          ) : (
            <span className="company-initial">
              {companyInitial(job.company)}
            </span>
          )}
        </div>
        <div className="feed-company">
          <strong>{job.company || "Company not listed"}</strong>
          <span>
            {[job.source, job.industries?.length
              ? job.industries.map((item) => INDUSTRIES[item] || item).join(", ")
              : ""].filter(Boolean).join(" · ")}
          </span>
        </div>
      </div>

      <h3 className="feed-title">{job.title}</h3>

      <div className="feed-pills">
        {job.salary && <span className="feed-pill pay">{job.salary}</span>}
        <span className="feed-pill">
          {job.location || "Location not specified"}
        </span>
        {modeLabel && <span className="feed-pill">{modeLabel}</span>}
        <span className="feed-pill">{levelLabel}</span>
        {typeLabel && <span className="feed-pill">{typeLabel}</span>}
        {(age || postInfo.label) && (
          <span className="feed-pill muted">{age || postInfo.label}</span>
        )}
      </div>

      {(matchedTotal > 0 || missingTotal > 0) && (
        <div className="feed-skills">
          <span className="feed-skills-label">Skills</span>
          <div className="skill-chips">
            {feedSkillChips(job.matchedSkills, "meets", 5, onToggleSkill)}
            {feedSkillChips(job.missingSkills, "missing", 4, onToggleSkill)}
          </div>
        </div>
      )}

      <JobComparison job={job} mode={mode} />

      <div className="feed-actions">
        <SkipJobControls
          job={job}
          reason={info.skipReason}
          canMarkDone={canMarkDone}
          onSkipJob={onSkipJob}
        />
        <button
          type="button"
          className="secondary"
          onClick={() => onToggleDone?.(job)}
          disabled={!canMarkDone}
          title={canMarkDone ? "" : "Sign in to save this marker"}
        >
          {info.manuallyDone ? "Undo done" : "Mark done"}
        </button>
        <SaveListingButton
          job={job}
          track={track}
          onSave={onSave}
          onApply={onApply}
        />
        <button
          type="button"
          className="secondary"
          onClick={() => setExpanded((current) => !current)}
          aria-expanded={expanded}
        >
          {expanded ? "Hide details" : "Details"}
        </button>
      </div>

      {expanded && (
        <div className="feed-detail">
          <JobCard {...props} forceExpanded />
        </div>
      )}
    </article>
  );
} // end FeedJobCard

const FEED_PAGE_SIZE = 20;

function feedSearchText(job) {
  return [
    job.title,
    job.company,
    job.location,
    job.salary,
    job.source,
    Array.isArray(job.matchedSkills) ? job.matchedSkills.join(" ") : "",
    Array.isArray(job.missingSkills) ? job.missingSkills.join(" ") : "",
    String(job.description || "").slice(0, 3000)
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
} // end feedSearchText

function feedMatches(job, tokens) {
  const text = feedSearchText(job);
  return tokens.every((token) => text.includes(token));
} // end feedMatches

function postedTime(job) {
  const raw =
    job?.postedAt ||
    job?.publishedAt ||
    job?.postedDate ||
    job?.publicationDate ||
    job?.date ||
    job?.createdAt;
  const time = Date.parse(raw || "");
  return Number.isFinite(time) ? time : 0;
} // end postedTime

function byNewest(list) {
  return [...list].sort((a, b) => postedTime(b) - postedTime(a));
} // end byNewest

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
  savedStatusByKey,
  manualDoneIds,
  offlineIds,
  skipRecords,
  viewedIds,
  canMarkDone,
  onMarkViewed,
  onToggleDone,
  onToggleOffline,
  onSkipJob,
  onShowSimilar,
  onJobScored,
  onWriteCoverLetter,
  onWriteResume,
  onEditSkills,
  onResearchCompany,
  onToggleSkill,
  highlightJobKey = "",
  onHighlightDone,
  yearsText = "",
  onSave,
  onApply,
  resumeText = "",
  skillText = "",
  request
}) {
  const [newOnly, setNewOnly] = useState(false);
  const [atsOnly, setAtsOnly] = useState(false);
  const [hideMarked, setHideMarked] = useState(false);
  const [query, setQuery] = useState("");
  const [sortMode, setSortMode] = useState("match");
  const [pageCount, setPageCount] = useState(1);

  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 8);

  useEffect(() => {
    setPageCount(1);
  }, [jobs, query, newOnly, atsOnly, hideMarked, sortMode]);

  // If the highlighted listing is not in the current results, drop the
  // highlight so it cannot hijack a later visit.
  useEffect(() => {
    if (
      highlightJobKey &&
      searched &&
      !loading &&
      !error &&
      jobs.length > 0 &&
      !jobs.some((job) => jobHighlightKey(job) === highlightJobKey)
    ) {
      onHighlightDone?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlightJobKey, jobs, searched, loading, error]);

  const recentJobs = jobs.filter((job) => postedDateInfo(job).isNew);
  const atsJobs = jobs.filter((job) => ATS_SOURCES.has(job.source));
  const visibleJobs = jobs.filter((job) => {
    if (newOnly && !postedDateInfo(job).isNew) return false;
    if (atsOnly && !ATS_SOURCES.has(job.source)) return false;

    if (hideMarked) {
      const key = listingDoneKey(job);
      const marked =
        (doneReasonsByListing?.get(key) || []).length > 0 ||
        offlineIds?.has(key) ||
        Boolean(skipRecords?.[key]);

      if (marked) return false;
    } // end if hideMarked

    if (tokens.length && !feedMatches(job, tokens)) return false;

    return true;
  });

  const totalVisible = visibleJobs.length;
  const shownCount = Math.min(totalVisible, FEED_PAGE_SIZE * pageCount);
  const hasMore = shownCount < totalVisible;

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

  const sortedSections = sections.map((section) => ({
    ...section,
    jobs:
      sortMode === "newest" ? byNewest(section.jobs) : byScore(section.jobs)
  }));

  let remaining = shownCount;
  const pagedSections = sortedSections.map((section) => {
    const pageJobs = section.jobs.slice(0, Math.max(0, remaining));
    remaining -= pageJobs.length;
    return { ...section, jobs: pageJobs };
  });

  return (
    <section aria-label="Job listings">
      <div className="results-header">
        <div>
          <p className="results-eyebrow">Recommended for you</p>
          <h2 className="results-title">Recommended Jobs</h2>
          <p className="results-subtitle">
            Jobs picked from your current search results. Review each listing on the source site before applying.
          </p>
        </div>
      </div>

      <p className="refresh-note">
        {updatedAt
          ? `Listings refreshed ${new Date(updatedAt).toLocaleString([], {
              dateStyle: "medium",
              timeStyle: "short"
            })}.`
          : ""}{" "}
        Listings refresh {refreshHours ? `every ${refreshHours} hours` : "automatically"}.
      </p>

      {jobs.length > 0 && (
        <div className="freshness-bar">
          <p role="status">
            {recentJobs.length} new in last 7 days · {atsJobs.length} ATS/company-board listing{atsJobs.length === 1 ? "" : "s"}.
            Undated listings are not labeled new.
          </p>
          <div className="feed-toolbar">
            <div className="app-search feed-search">
              <input
                type="search"
                placeholder="Search title, skill or company"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label="Search jobs"
              />
            </div>
            <div className="filter-actions">
              <button
                type="button"
                aria-pressed={sortMode === "match"}
                onClick={() => setSortMode("match")}
              >
                Best match
              </button>
              <button
                type="button"
                aria-pressed={sortMode === "newest"}
                onClick={() => setSortMode("newest")}
              >
                Newest
              </button>
              <button
                type="button"
                aria-pressed={newOnly}
                onClick={() => setNewOnly((current) => !current)}
              >
                {newOnly ? "Show all dates" : "New only"}
              </button>
              <button
                type="button"
                aria-pressed={atsOnly}
                onClick={() => setAtsOnly((current) => !current)}
                title="Shows listings from known ATS/company-board sources (Greenhouse, Lever, Ashby, SmartRecruiters, Workable, Teamtailor, Recruitee)."
              >
                {atsOnly ? "All sources" : "ATS / company boards"}
              </button>
              <button
                type="button"
                aria-pressed={hideMarked}
                onClick={() => setHideMarked((current) => !current)}
                title="Hides listings you marked done, offline, or not applying."
              >
                {hideMarked ? "Show marked" : "Hide marked"}
              </button>
            </div>
          </div>
        </div>
      )}

      {loading && <JobLoading />}

      {error && <p role="alert" className="error">{error}</p>}

      {warnings.length > 0 && (
        <p role="status">Some sources could not be loaded: {warnings.join(" · ")}</p>
      )}

      {strongMatches.length > 0 && (
        <p role="status" className="match-status">
          <BellRing size={16} aria-hidden="true" />
          {strongMatches.length} strong match{strongMatches.length === 1 ? "" : "es"} at or above {formatScore(MATCH_ALERT_THRESHOLD)}/10.
        </p>
      )}

      {searched && !loading && !error && jobs.length === 0 && (
        <p>No listings matched in the current results.</p>
      )}

      {visibleJobs.length === 0 && jobs.length > 0 && (newOnly || atsOnly || hideMarked || tokens.length > 0) && (
        <p>
          No listings match the selected filter{newOnly && atsOnly ? "s" : ""}.
          {tokens.length > 0 ? " Try a different search." : ""}
          {newOnly ? " No dated listings were posted in the last 7 days." : ""}
          {atsOnly ? " No ATS/company-board listings are in the current results." : ""}
          {hideMarked ? " Every listing is marked done, offline, or not applying." : ""}
        </p>
      )}

      {pagedSections.some((section) => section.jobs.length > 0) && (
        <div className="job-feed">
          {pagedSections.map(
            (section) =>
              section.jobs.length > 0 && (
                <section className="feed-section" key={section.id}>
                  <div className="feed-section-head">
                    <h3>{section.title}</h3>
                    {section.note && <p>{section.note}</p>}
                  </div>
                  {section.jobs.map((job) => (
                    <FeedJobCard
                      key={job.id}
                      job={job}
                      highlighted={
                        Boolean(highlightJobKey) &&
                        jobHighlightKey(job) === highlightJobKey
                      }
                      track={track}
                      mode={mode}
                      doneReasonsByListing={doneReasonsByListing}
                      savedStatusByKey={savedStatusByKey}
                      manualDoneIds={manualDoneIds}
                      offlineIds={offlineIds}
                      skipRecords={skipRecords}
                      viewedIds={viewedIds}
                      canMarkDone={canMarkDone}
                      onMarkViewed={onMarkViewed}
                      onToggleDone={onToggleDone}
                      onToggleOffline={onToggleOffline}
                      onSkipJob={onSkipJob}
                      onShowSimilar={onShowSimilar}
                      onJobScored={onJobScored}
                      onWriteCoverLetter={onWriteCoverLetter}
                      onWriteResume={onWriteResume}
                      onEditSkills={onEditSkills}
                      onResearchCompany={onResearchCompany}
                      onToggleSkill={onToggleSkill}
                      yearsText={yearsText}
                      onSave={onSave}
                      onApply={onApply}
                      resumeText={resumeText}
                      skillText={skillText}
                      request={request}
                      onHighlightDone={onHighlightDone}
                    />
                  ))}
                </section>
              )
          )}
        </div>
      )}

      {hasMore && (
        <div className="feed-more">
          <p>
            Showing {shownCount} of {totalVisible} listings.
          </p>
          <button
            type="button"
            className="secondary"
            onClick={() => setPageCount((current) => current + 1)}
          >
            Load more jobs
          </button>
        </div>
      )}

      {jobs.length > 0 && (
        <p className="sources-line">
          Sources:{" "}
          {[...new Set(jobs.map((job) => job.source))]
            .filter(Boolean)
            .map((source, index) => (
              <span key={source}>
                {index > 0 ? ", " : ""}
                {SOURCE_URLS[source] ? (
                  <a href={SOURCE_URLS[source]} target="_blank" rel="noopener noreferrer">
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
