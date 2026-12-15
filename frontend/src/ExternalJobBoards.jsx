import { useState } from "react";

import {
  buildExternalBoards,
  defaultExternalKeywords,
  externalLocation
} from "./externalBoards.js";
import SaveListingButton from "./SaveListingButton.jsx";
import SkipJobControls from "./SkipJobControls.jsx";
import JobLoading from "./components/JobLoading.jsx";
import CompanyJobs from "./components/CompanyJobs.jsx";
import PasteScoreBox from "./components/PasteScoreBox.jsx";
import { fitForScore, formatScore } from "./tracks.js";
import { listingDoneKey, postedDateInfo, recentJobPreviews } from "./listingKeys.js";

export default function ExternalJobBoards({
  track,
  mode,
  area,
  jobs,
  searched,
  loading,
  onAddFoundJob,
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
  onJobScored,
  skillText,
  yearsText = "",
  request
}) {
  const [keywords, setKeywords] = useState(() => defaultExternalKeywords(track));
  const [copied, setCopied] = useState(false);

  const suggestedKeywords = defaultExternalKeywords(track);
  const location = externalLocation(mode, area);
  const boards = buildExternalBoards({ keywords, location, mode });
  const recentJobs = recentJobPreviews(jobs, 4);
  const datedCount = jobs.filter((job) => postedDateInfo(job).label).length;

  async function copySearchTerms() {
    try {
      await navigator.clipboard.writeText(`${keywords.trim()} — ${location}`);
      setCopied(true);
    } catch {
      setCopied(false);
    } // end try/catch
  } // end copySearchTerms

  return (
    <section className="external-boards" aria-labelledby="external-boards-title">
      <h2 id="external-boards-title" className="group-title">
        Search other job boards
      </h2>
      <p className="external-intro">
        These links open each board&apos;s own search in a new tab. Job Match
        Assistant does not import their listings, score them, or apply for you.
        Review the results and apply on the board&apos;s site.
      </p>

      <label htmlFor="external-keywords">Keywords for other boards</label>
      <div className="external-keywords-row">
        <input
          id="external-keywords"
          type="text"
          value={keywords}
          onChange={(event) => {
            setKeywords(event.target.value);
            setCopied(false);
          }}
          placeholder={suggestedKeywords}
        />
        <button type="button" onClick={() => setKeywords(suggestedKeywords)}>
          Use track default
        </button>
      </div>
      <p className="external-meta">
        Location sent to boards: <strong>{location}</strong>. Edit the keywords
        above to narrow or broaden each search.
      </p>

      <ul className="board-grid">
        {boards.map((board) => (
          <li key={board.id} className="board-card">
            <a
              className="board-link"
              href={board.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              Search {board.name} <span aria-hidden="true">↗</span>
            </a>
            {board.note && <p className="board-note">{board.note}</p>}
            {board.manual && (
              <button type="button" onClick={copySearchTerms}>
                {copied ? "Copied" : "Copy search terms"}
              </button>
            )}
            <button
              type="button"
              className="secondary"
              onClick={() => onAddFoundJob?.(board.name)}
            >
              Add a job found here
            </button>
          </li>
        ))}
      </ul>

      <div className="board-preview">
        <h3>Recent listings preview</h3>
        <p className="external-meta">
          A quick look at dated results already fetched by <strong>Find real
          jobs</strong>. This is not a preview of LinkedIn, Indeed, or the other
          boards above — those stay link-only, with no scraping or importing.
          Only sources that provide a posting date can appear here.
        </p>

        {loading && <JobLoading />}

        {!loading && !searched && (
          <p>Run Find real jobs to fill this preview.</p>
        )}

        {!loading && searched && recentJobs.length === 0 && (
          <p>No dated listings from the last 7 days in the current results.</p>
        )}

        {!loading && recentJobs.length > 0 && (
          <ul className="preview-list">
            {recentJobs.map((job) => {
              const dateInfo = postedDateInfo(job);
              const key = listingDoneKey(job);
              const doneReasons = doneReasonsByListing?.get(key) || [];
              const isDone = doneReasons.length > 0;
              const manuallyDone = manualDoneIds?.has(key) ?? false;
              const isOffline = offlineIds?.has(key) ?? false;
              const skipReason = skipRecords?.[key] || "";
              const fit =
                typeof job.matchScore === "number"
                  ? fitForScore(job.matchScore)
                  : null;

              return (
                <li
                  key={`${job.source}:${job.id}`}
                  className={isOffline ? "preview-offline" : ""}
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
                  <strong>
                    {job.title} · {job.company || "Company not listed"}
                  </strong>
                  <p>
                    {dateInfo.label} · Source: {job.source} ·{" "}
                    {job.location || "Location not specified"}
                  </p>
                  {job.url && (
                    <a
                      href={job.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      View listing <span aria-hidden="true">↗</span>
                    </a>
                  )}
                  {typeof job.matchScore === "number" ? (
                    <p className="fit-note">
                      Match: <strong>{formatScore(job.matchScore)}/10</strong>
                      {fit ? ` — ${fit.label}` : ""}
                    </p>
                  ) : (
                    <PasteScoreBox
                      track={track}
                      title={job.title}
                      skillText={skillText}
                      yearsText={yearsText}
                      request={request}
                      onScored={(result) => onJobScored?.(job, result)}
                    />
                  )}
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
                    <SkipJobControls
                      job={job}
                      reason={skipReason}
                      canMarkDone={canMarkDone}
                      onSkipJob={onSkipJob}
                    />
                  </div>
                  <CompanyJobs job={job} request={request} />
                </li>
              );
            })}
          </ul>
        )}

        {jobs.length > 0 && (
          <p className="external-meta">
            {datedCount} of {jobs.length} current listings have a usable posting
            date.
          </p>
        )}
      </div>

      <p className="external-footnote">
        Boards that need an account will ask you to sign in on their own site.
        Jobs found here are not added to this app automatically — use{" "}
        <strong>Add a job found here</strong> to enter and save one yourself.
      </p>
    </section>
  );
} // end ExternalJobBoards
