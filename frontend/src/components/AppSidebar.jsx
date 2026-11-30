import { Sparkles } from "lucide-react";

import { TRACKS } from "../tracks.js";
import { postedDateInfo } from "../listingKeys.js";
import AppNav from "./AppNav.jsx";

export default function AppSidebar({
  page,
  onChangePage,
  onSignOut,
  email,
  track,
  onTrackChange,
  selectedJob,
  similarListings,
  onSelectJob,
  onClearSelected
}) {
  return (
    <aside className="app-sidebar" aria-label="App sidebar">
      <div className="sidebar-brand">
        <span className="sidebar-mark" aria-hidden="true">
          JAT
        </span>
        <div>
          <strong>Job Match Assistant</strong>
          <p>Track your search</p>
        </div>
      </div>

      <AppNav
        page={page}
        onChangePage={onChangePage}
        onSignOut={onSignOut}
      />

      <div className="sidebar-section">
        <label htmlFor="sidebar-track">Career track</label>
        <select
          id="sidebar-track"
          value={track}
          onChange={(event) => onTrackChange(event.target.value)}
        >
          {Object.entries(TRACKS).map(([id, option]) => (
            <option key={id} value={id}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="sidebar-section">
        <p className="sidebar-account">
          Signed in as <strong>{email}</strong>
        </p>
      </div>

      <div className="sidebar-section sidebar-similar">
        <h2>
          <Sparkles size={18} aria-hidden="true" />
          Similar Jobs
        </h2>

        {!selectedJob ? (
          <p>
            Open <strong>Similar jobs</strong> on a listing to compare it with
            the other results from this search.
          </p>
        ) : (
          <>
            <p className="sidebar-selected">
              Based on <strong>{selectedJob.title}</strong> ·{" "}
              {selectedJob.company || "Company not listed"}
            </p>

            {similarListings.length === 0 ? (
              <p>No close matches in the current results.</p>
            ) : (
              <ul className="similar-list">
                {similarListings.map((job) => {
                  const dateInfo = postedDateInfo(job);

                  return (
                    <li key={`${job.source}:${job.id}`}>
                      <button type="button" onClick={() => onSelectJob(job)}>
                        <strong>{job.title}</strong>
                        <span>{job.company || "Company not listed"}</span>
                        <small>
                          {job.source || "Source not listed"} ·{" "}
                          {dateInfo.label || "Date not provided"}
                        </small>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            <button
              type="button"
              className="secondary"
              onClick={onClearSelected}
            >
              Clear selection
            </button>
          </>
        )}

        <p className="sidebar-note">
          Suggestions come only from the current discovery results. They are not
          new searches or verified matches.
        </p>
      </div>
    </aside>
  );
} // end AppSidebar
