import { useEffect, useMemo, useRef, useState } from "react";
import { Building2, Compass, GraduationCap, MapPin, RefreshCw, Search } from "lucide-react";

import JobFacts from "./JobFacts.jsx";
import JobComparison from "./JobComparison.jsx";
import JobInsights from "./JobInsights.jsx";
import SaveListingButton from "../SaveListingButton.jsx";
import SkipJobControls from "../SkipJobControls.jsx";
import { descriptionText } from "../descriptionText.js";
import { jobLogo } from "../favicon.js";
import {
  employmentTypeLabel,
  seniorityLabel,
  workModeLabel
} from "../jobFields.js";
import { listingDoneKey, postedDateInfo } from "../listingKeys.js";
import { PERKS, jobPerks } from "../explorePerks.js";
import {
  INDUSTRIES,
  TRACKS,
  fitForScore,
  formatScore,
  parseSkills
} from "../tracks.js";

const PAGE_SIZE = 20;
const MAX_PERKS = 5;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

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

function searchText(job) {
  return [
    job.title,
    job.company,
    job.location,
    job.salary,
    job.source,
    Array.isArray(job.industries) ? job.industries.join(" ") : "",
    String(job.description || "").slice(0, 3000)
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
} // end searchText

function companyInitial(name) {
  const text = String(name || "").trim();
  return text ? text[0].toUpperCase() : "J";
} // end companyInitial

function industryLabel(job) {
  const first = Array.isArray(job?.industries) ? job.industries[0] : "";
  return INDUSTRIES[first] || "";
} // end industryLabel

function isRemoteJob(job) {
  return (
    String(job?.workMode || "").toLowerCase() === "remote" ||
    /\bremote\b/i.test(String(job?.location || ""))
  );
} // end isRemoteJob

function ExploreGrade({ job, track, skillText, request }) {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function grade() {
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const data = await request("/api/matches/rescore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          track,
          skills: parseSkills(skillText),
          title: String(job.title || "").slice(0, 150),
          description: descriptionText(job.description || "").slice(0, 10000),
          url: String(job.url || "").slice(0, 500)
        })
      });
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  } // end grade

  const fit =
    result && typeof result.matchScore === "number"
      ? fitForScore(result.matchScore)
      : null;
  const matched = Array.isArray(result?.matchedSkills) ? result.matchedSkills : [];
  const missing = Array.isArray(result?.missingSkills) ? result.missingSkills : [];

  return (
    <div className="explore-grade">
      {!result ? (
        <button
          type="button"
          className="secondary"
          onClick={grade}
          disabled={loading}
        >
          <GraduationCap size={16} aria-hidden="true" />
          {loading ? "Grading..." : "Grade my fit"}
        </button>
      ) : (
        <>
          <p className="insights-head">
            <GraduationCap size={15} aria-hidden="true" /> Match grade
            {typeof result.matchScore === "number" && (
              <>
                {" "}
                <strong>
                  {formatScore(result.matchScore)}/10
                </strong>
                {fit ? ` — ${fit.label}` : ""}
              </>
            )}
            <button
              type="button"
              className="secondary insights-refresh"
              onClick={grade}
              disabled={loading}
            >
              {loading ? "Grading..." : "Re-grade"}
            </button>
          </p>
          {matched.length > 0 && (
            <p className="explore-grade-line">
              <span className="meets">✓</span> {matched.join(", ")}
            </p>
          )}
          {missing.length > 0 && (
            <p className="explore-grade-line muted">
              <span className="missing">+</span> {missing.join(", ")}
            </p>
          )}
          {result.reason && (
            <p className="explore-grade-line muted">{result.reason}</p>
          )}
          {typeof result.matchScore !== "number" && (
            <p className="insights-note">
              Not enough skill overlap in this listing to grade.
            </p>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <p className="insights-note">
        Graded against your {TRACKS[track]?.label || track} skills
        {result?.aiGraded ? " by AI" : ""}.
      </p>
    </div>
  );
} // end ExploreGrade

function ExploreJobCard({
  job,
  track,
  mode,
  request,
  resumeText,
  skillText,
  appliedListingIds,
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
  onResearchCompany
}) {
  const [expanded, setExpanded] = useState(false);
  const key = listingDoneKey(job);
  const manuallyDone = manualDoneIds?.has(key) ?? false;
  const isApplied = appliedListingIds?.has(key) ?? false;
  const isDone = manuallyDone || isApplied;
  const isOffline = offlineIds?.has(key) ?? false;
  const skipReason = skipRecords?.[key] || "";
  const viewed = viewedIds?.has(key) ?? false;
  const declined = isOffline || Boolean(skipReason);
  const logo = jobLogo(job);
  const postInfo = postedDateInfo(job);
  const age = ageLabel(job);
  const modeLabel = workModeLabel(job, "");
  const typeLabel = employmentTypeLabel(job);
  const levelLabel = seniorityLabel(job);
  const detected = isRemoteJob(job) ? "Remote" : modeLabel;
  const settled = isDone || declined || viewed;

  if (settled && !expanded) {
    return (
      <article
        className={`feed-card feed-compact-card explore-card${isDone ? " feed-done" : ""}${declined ? " feed-declined" : ""}${viewed && !isDone && !declined ? " feed-viewed" : ""}`}
      >
        <div className="feed-compact-row">
          <div className="feed-brand" aria-hidden="true">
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
              {isDone && (
                <span className="job-pill done-pill">
                  {isApplied ? "✓ Applied" : "✓ Done"}
                </span>
              )}
              {isOffline && <span className="job-pill">Offline</span>}
              {skipReason && (
                <span className="job-pill skip-pill">Not applying</span>
              )}
              {viewed && !isDone && !declined && (
                <span className="job-pill looked-at">Looked at</span>
              )}
              {job.salary && (
                <span className="job-pill pay-pill">Pay listed</span>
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
            {isOffline && <p className="offline-badge">✕ Offline</p>}
            {skipReason && (
              <p className="skip-badge">Not applying — {skipReason}</p>
            )}
            {isDone && !skipReason && !isOffline && (
              <p className="done-badge">
                {isApplied
                  ? manuallyDone
                    ? "✓ Applied · marked done"
                    : "✓ Applied"
                  : "✓ Marked done"}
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
          </div>
        </div>
      </article>
    );
  } // end compact settled card

  return (
    <article
      className={`feed-card explore-card${isDone ? " feed-done" : ""}${declined ? " feed-declined" : ""}${viewed && !isDone && !declined ? " feed-viewed" : ""}`}
    >
      <div className="feed-badges">
        {postInfo.isNew && !isDone && !declined && !viewed && (
          <span className="new-badge">New!</span>
        )}
        {detected === "Remote" && <span className="job-pill">Remote</span>}
        {job.salary && <span className="job-pill pay-pill">Pay listed</span>}
        {isDone && (
          <span className="job-pill done-pill">
            {isApplied ? "✓ Applied" : "✓ Done"}
          </span>
        )}
        {isOffline && <span className="job-pill">Offline</span>}
        {skipReason && <span className="job-pill skip-pill">Not applying</span>}
        {viewed && !isDone && !declined && (
          <span className="job-pill looked-at">Looked at</span>
        )}
      </div>

      {isOffline && <p className="offline-badge">✕ Offline</p>}
      {skipReason && (
        <p className="skip-badge">Not applying — {skipReason}</p>
      )}
      {isDone && !skipReason && !isOffline && (
        <p className="done-badge">
          {isApplied
            ? manuallyDone
              ? "✓ Applied · marked done"
              : "✓ Applied"
            : "✓ Marked done"}
        </p>
      )}

      <div className="feed-head">
        <div className="feed-brand" aria-hidden="true">
          {logo ? (
            <img src={logo} alt="" className="company-logo" loading="lazy" />
          ) : (
            <span className="company-initial">{companyInitial(job.company)}</span>
          )}
        </div>
        <div className="feed-company">
          <strong>{job.company || "Company not listed"}</strong>
          <span>
            {[industryLabel(job), job.source].filter(Boolean).join(" · ")}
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
        {age && <span className="feed-pill muted">{age}</span>}
      </div>

      {job.description && (
        <p className="explore-snippet">
          {descriptionText(job.description).slice(0, 240)}
          {descriptionText(job.description).length > 240 ? "…" : ""}
        </p>
      )}

      <div className="feed-actions">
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
        <button
          type="button"
          className="secondary"
          onClick={() => setExpanded((current) => !current)}
          aria-expanded={expanded}
        >
          {expanded ? "Hide details" : "Details"}
        </button>
        <details className="tool-menu">
          <summary className="secondary">More</summary>
          <div className="tool-menu-items">
            <button
              type="button"
              className="secondary"
              onClick={() =>
                onResearchCompany?.({
                  company: job.company,
                  title: job.title,
                  description: job.description
                })
              }
            >
              <Building2 size={15} aria-hidden="true" />
              Company info
            </button>
            {job.url && (
              <a
                className="secondary"
                href={job.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onMarkViewed?.(job)}
              >
                View listing
              </a>
            )}
          </div>
        </details>
      </div>

      {expanded && (
        <div className="feed-detail explore-detail">
          <JobFacts job={job} mode={mode} />
          <JobComparison job={job} mode={mode} />
          <ExploreGrade
            job={job}
            track={track}
            skillText={skillText}
            request={request}
          />
          <JobInsights
            job={job}
            track={track}
            resumeText={resumeText}
            request={request}
          />
          {job.description && (
            <div className="explore-description">
              <h4>Job description</h4>
              <p>{descriptionText(job.description).slice(0, 4000)}</p>
            </div>
          )}
        </div>
      )}
    </article>
  );
} // end ExploreJobCard

function ageLabel(job) {
  const time = postedTime(job);
  if (!time) return "";
  const days = Math.max(0, Math.floor((Date.now() - time) / 86400000));
  if (days === 0) return "Posted today";
  if (days === 1) return "Posted yesterday";
  if (days < 30) return `Posted ${days}d ago`;
  return "";
} // end ageLabel

export default function ExploreView({
  request,
  track,
  mode,
  resumeText,
  skillText,
  appliedListingIds,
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
  onResearchCompany,
  onChangePage
}) {
  const [jobs, setJobs] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [query, setQuery] = useState("");
  const [locationQuery, setLocationQuery] = useState("");
  const [quick, setQuick] = useState({
    remote: false,
    newWeek: false,
    pay: false,
    entry: false
  });
  const [perks, setPerks] = useState(() => new Set());
  const [industry, setIndustry] = useState("");
  const [company, setCompany] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const resultsRef = useRef(null);

  async function load() {
    setLoading(true);
    setError("");

    try {
      const data = await request("/api/discover/explore");
      setJobs(Array.isArray(data.jobs) ? data.jobs : []);
      setTotal(typeof data.total === "number" ? data.total : 0);
      setUpdatedAt(data.updatedAt || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setSearched(true);
    }
  } // end load

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 8);
  const locationTokens = locationQuery
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 4);

  function matchesQuick(job) {
    if (quick.remote && !isRemoteJob(job)) return false;
    if (quick.newWeek && Date.now() - postedTime(job) > WEEK_MS) return false;
    if (quick.pay && !job.salary) return false;
    if (quick.entry && seniorityLabel(job) !== "Entry level") return false;
    return true;
  } // end matchesQuick

  function matchesLocation(job) {
    if (!locationTokens.length) return true;
    const haystack = `${job.location || ""} ${workModeLabel(job, "")}`.toLowerCase();
    return locationTokens.every((token) => haystack.includes(token));
  } // end matchesLocation

  const searchedJobs = useMemo(() => {
    return jobs.filter((job) => {
      const text = searchText(job);
      if (tokens.length && !tokens.every((token) => text.includes(token))) {
        return false;
      }
      if (!matchesLocation(job)) return false;
      if (!matchesQuick(job)) return false;
      if (industry && !(job.industries || []).includes(industry)) return false;
      if (
        company &&
        String(job.company || "").trim().toLowerCase() !== company.toLowerCase()
      ) {
        return false;
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobs, query, locationQuery, quick, industry, company]);

  const perkCounts = useMemo(() => {
    const counts = new Map();
    for (const job of searchedJobs) {
      for (const id of jobPerks(job)) {
        counts.set(id, (counts.get(id) || 0) + 1);
      }
    }
    return counts;
  }, [searchedJobs]);

  const filteredJobs = useMemo(() => {
    if (!perks.size) return searchedJobs;
    return searchedJobs.filter((job) => {
      const own = new Set(jobPerks(job));
      for (const id of perks) {
        if (!own.has(id)) return false;
      }
      return true;
    });
  }, [searchedJobs, perks]);

  const sectorCounts = useMemo(() => {
    const counts = new Map();
    for (const job of searchedJobs) {
      for (const id of job.industries || []) {
        counts.set(id, (counts.get(id) || 0) + 1);
      }
    }
    return [...counts.entries()]
      .map(([id, count]) => ({ id, count, label: INDUSTRIES[id] || id }))
      .sort((a, b) => b.count - a.count);
  }, [searchedJobs]);

  const companyGroups = useMemo(() => {
    const groups = new Map();
    for (const job of searchedJobs) {
      const name = String(job.company || "").trim();
      if (!name) continue;
      const key = name.toLowerCase();
      const existing = groups.get(key);
      if (existing) {
        existing.count += 1;
        if (isRemoteJob(job)) existing.remote = true;
      } else {
        groups.set(key, {
          name,
          count: 1,
          remote: isRemoteJob(job),
          industry: industryLabel(job),
          location: job.location || "",
          representative: job
        });
      }
    }
    return [...groups.values()]
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);
  }, [searchedJobs]);

  const newThisWeek = useMemo(() => {
    const cutoff = Date.now() - WEEK_MS;
    return searchedJobs
      .filter((job) => postedTime(job) >= cutoff)
      .sort((a, b) => postedTime(b) - postedTime(a))
      .slice(0, 3);
  }, [searchedJobs]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [query, locationQuery, quick, perks, industry, company, jobs]);

  const visibleJobs = filteredJobs.slice(0, visibleCount);
  const hasMore = visibleCount < filteredJobs.length;

  function toggleQuick(key) {
    setQuick((current) => ({ ...current, [key]: !current[key] }));
  } // end toggleQuick

  function togglePerk(id) {
    setPerks((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else if (next.size < MAX_PERKS) {
        next.add(id);
      }
      return next;
    });
  } // end togglePerk

  function scrollToResults() {
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  } // end scrollToResults

  const quickFilters = [
    ["remote", "Fully remote"],
    ["newWeek", "New this week"],
    ["pay", "Pay up front"],
    ["entry", "Entry level"]
  ];

  return (
    <section className="explore" aria-label="Explore jobs">
      <div className="results-header">
        <div>
          <p className="results-eyebrow">Explore</p>
          <h2 className="results-title">What would you love to work on?</h2>
          <p className="results-subtitle">
            Search every live remote role we track — across all your career
            tracks — then filter by perk, sector, or company.
          </p>
        </div>
        <button
          type="button"
          className="secondary"
          onClick={() => void load()}
          disabled={loading}
        >
          <RefreshCw size={15} aria-hidden="true" />
          {loading ? "Loading…" : "Refresh"}
        </button>
      </div>

      <form
        className="explore-search"
        onSubmit={(event) => {
          event.preventDefault();
          scrollToResults();
        }}
      >
        <div className="app-search explore-search-field">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            placeholder="Title, skill or company"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Search jobs"
          />
        </div>
        <div className="app-search explore-search-field">
          <MapPin size={16} aria-hidden="true" />
          <input
            type="search"
            placeholder="Location (e.g. United States, Remote)"
            value={locationQuery}
            onChange={(event) => setLocationQuery(event.target.value)}
            aria-label="Filter by location"
          />
        </div>
        <button type="submit" disabled={loading}>
          Search jobs
        </button>
      </form>

      <div className="explore-quick" role="group" aria-label="Quick filters">
        {quickFilters.map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`explore-chip${quick[key] ? " active" : ""}`}
            aria-pressed={quick[key]}
            onClick={() => toggleQuick(key)}
          >
            {label}
          </button>
        ))}
        {company && (
          <button
            type="button"
            className="explore-chip active"
            onClick={() => setCompany("")}
            title="Clear company filter"
          >
            {company} ×
          </button>
        )}
        {industry && (
          <button
            type="button"
            className="explore-chip active"
            onClick={() => setIndustry("")}
            title="Clear sector filter"
          >
            {INDUSTRIES[industry] || industry} ×
          </button>
        )}
      </div>

      {error && <p role="alert" className="error">{error}</p>}

      {loading && <p className="explore-status">Searching every live role…</p>}

      {searched && !loading && (
        <div className="explore-count" ref={resultsRef}>
          <p>
            <strong>{filteredJobs.length}</strong> match
            {filteredJobs.length === 1 ? "" : "es"} are waiting for your
            review
            {total > jobs.length ? ` (of ${total} found)` : ""}.
          </p>
          <button
            type="button"
            className="secondary"
            onClick={() => onChangePage?.("jobs")}
          >
            See ranked matches
          </button>
          {updatedAt && (
            <span className="explore-updated">
              Listings refreshed{" "}
              {new Date(updatedAt).toLocaleString([], {
                dateStyle: "medium",
                timeStyle: "short"
              })}
              .
            </span>
          )}
        </div>
      )}

      {newThisWeek.length > 0 && !company && !industry && !perks.size && (
        <div className="explore-rail">
          <div className="explore-rail-head">
            <h3>New this week</h3>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setQuick((current) => ({ ...current, newWeek: true }));
                scrollToResults();
              }}
            >
              See all
            </button>
          </div>
          <p className="explore-rail-note">
            Posted in the last seven days.
          </p>
          <div className="explore-rail-jobs">
            {newThisWeek.map((job) => (
              <ExploreJobCard
                key={job.id || `${job.title}|${job.company}`}
                job={job}
                track={track}
                mode={mode}
                request={request}
                resumeText={resumeText}
                skillText={skillText}
                appliedListingIds={appliedListingIds}
                manualDoneIds={manualDoneIds}
                offlineIds={offlineIds}
                skipRecords={skipRecords}
                viewedIds={viewedIds}
                canMarkDone={canMarkDone}
                onMarkViewed={onMarkViewed}
                onToggleDone={onToggleDone}
                onToggleOffline={onToggleOffline}
                onSkipJob={onSkipJob}
                onSave={onSave}
                onApply={onApply}
                onResearchCompany={onResearchCompany}
              />
            ))}
          </div>
        </div>
      )}

      {perkCounts.size > 0 && (
        <div className="explore-perks">
          <h3>Start from a perk</h3>
          <p>
            Tick up to {MAX_PERKS} to show jobs offering them all. Counts are
            live listings in the current results.
          </p>
          <div className="explore-perk-grid">
            {PERKS.filter((perk) => perkCounts.has(perk.id)).map((perk) => (
              <button
                key={perk.id}
                type="button"
                className={`explore-perk${perks.has(perk.id) ? " active" : ""}`}
                aria-pressed={perks.has(perk.id)}
                disabled={!perks.has(perk.id) && perks.size >= MAX_PERKS}
                onClick={() => togglePerk(perk.id)}
              >
                <span>{perk.label}</span>
                <strong>{perkCounts.get(perk.id).toLocaleString()}</strong>
              </button>
            ))}
          </div>
          {perks.size > 0 && (
            <button
              type="button"
              className="secondary"
              onClick={() => setPerks(new Set())}
            >
              Clear perks
            </button>
          )}
        </div>
      )}

      {searched && !loading && filteredJobs.length > 0 && (
        <div className="job-feed explore-results">
          {visibleJobs.map((job) => (
            <ExploreJobCard
              key={job.id || `${job.title}|${job.company}`}
              job={job}
              track={track}
              mode={mode}
              request={request}
              resumeText={resumeText}
              skillText={skillText}
              appliedListingIds={appliedListingIds}
              manualDoneIds={manualDoneIds}
              offlineIds={offlineIds}
              skipRecords={skipRecords}
              viewedIds={viewedIds}
              canMarkDone={canMarkDone}
              onMarkViewed={onMarkViewed}
              onToggleDone={onToggleDone}
              onToggleOffline={onToggleOffline}
              onSkipJob={onSkipJob}
              onSave={onSave}
              onApply={onApply}
              onResearchCompany={onResearchCompany}
            />
          ))}
        </div>
      )}

      {searched && !loading && filteredJobs.length === 0 && jobs.length > 0 && (
        <p className="explore-status">
          No listings match your search and filters. Try clearing a perk or
          the location box.
        </p>
      )}

      {hasMore && (
        <div className="feed-more">
          <p>
            Showing {visibleJobs.length} of {filteredJobs.length} matches.
          </p>
          <button
            type="button"
            className="secondary"
            onClick={() => setVisibleCount((current) => current + PAGE_SIZE)}
          >
            Load more jobs
          </button>
        </div>
      )}

      {companyGroups.length > 0 && (
        <div className="explore-companies">
          <div className="explore-rail-head">
            <h3>Companies hiring now</h3>
          </div>
          <p className="explore-rail-note">
            Employers with the most open roles in your current results.
          </p>
          <div className="explore-company-grid">
            {companyGroups.map((group) => {
              const logo = jobLogo(group.representative);
              return (
                <button
                  key={group.name}
                  type="button"
                  className="explore-company-card"
                  onClick={() => {
                    setCompany(group.name);
                    scrollToResults();
                  }}
                >
                  <span className="explore-company-logo" aria-hidden="true">
                    {logo ? (
                      <img src={logo} alt="" loading="lazy" />
                    ) : (
                      companyInitial(group.name)
                    )}
                  </span>
                  <span className="explore-company-info">
                    <strong>{group.name}</strong>
                    <span>
                      {[group.industry, group.location]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    <span className="explore-company-meta">
                      {group.count} open role{group.count === 1 ? "" : "s"}
                      {group.remote ? " · Remote" : ""}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {sectorCounts.length > 0 && (
        <div className="explore-sectors">
          <h3>Browse by sector</h3>
          <div className="explore-sector-row">
            {sectorCounts.map((sector) => (
              <button
                key={sector.id}
                type="button"
                className={`explore-chip${industry === sector.id ? " active" : ""}`}
                aria-pressed={industry === sector.id}
                onClick={() =>
                  setIndustry((current) =>
                    current === sector.id ? "" : sector.id
                  )
                }
              >
                {sector.label} · {sector.count}
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="sources-line">
        <Compass size={14} aria-hidden="true" /> Explore searches listings
        gathered from every career track. Verify each role on the source site
        before applying.
      </p>
    </section>
  );
} // end ExploreView
