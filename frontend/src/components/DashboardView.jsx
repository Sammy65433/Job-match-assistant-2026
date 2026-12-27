import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Briefcase,
  CalendarClock,
  Flame,
  Save,
  Sparkles
} from "lucide-react";

import { TRACKS, parseSkills } from "../tracks.js";

const WEEKLY_GOAL = 5;

const STATUS_LABELS = {
  saved: "Saved",
  ready: "Ready",
  applied: "Applied",
  interview: "Interview",
  closed: "Closed",
  rejected: "Not selected"
};

function localDayKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
} // end localDayKey

function appliedDates(jobs) {
  const dates = new Set();

  for (const job of jobs) {
    const isApplied =
      job.status === "applied" ||
      job.status === "interview" ||
      job.status === "closed" ||
      job.status === "rejected";

    const raw = job.appliedAt || (isApplied ? job.createdAt : null);

    if (!raw) continue;

    const time = Date.parse(raw);

    if (Number.isFinite(time)) dates.add(localDayKey(new Date(time)));
  } // end for jobs

  return dates;
} // end appliedDates

function streakDays(dates) {
  const cursor = new Date();
  let streak = 0;

  // Today may not have an application yet — start from yesterday in that case.
  if (!dates.has(localDayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  } // end if no application today

  while (dates.has(localDayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  } // end while

  return streak;
} // end streakDays

function lastSevenDays(dates) {
  const days = [];

  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date();
    date.setDate(date.getDate() - offset);
    const key = localDayKey(date);
    days.push({
      key,
      label: date.toLocaleDateString([], { weekday: "narrow" }),
      applied: dates.has(key),
      today: offset === 0
    });
  } // end for offsets

  return days;
} // end lastSevenDays

function upcomingInterviews(jobs) {
  const now = Date.now();
  const rounds = [];

  for (const job of jobs) {
    for (const round of Array.isArray(job.interviews) ? job.interviews : []) {
      const time = Date.parse(round?.scheduledAt);

      if (Number.isFinite(time) && time > now) {
        rounds.push({ job, round, time });
      } // end if future
    } // end for rounds
  } // end for jobs

  return rounds.sort((a, b) => a.time - b.time);
} // end upcomingInterviews

export default function DashboardView({
  request,
  track,
  trackLabel,
  skillText,
  yearsText,
  onChangePage
}) {
  const [jobs, setJobs] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestRef = useRef(request);
  requestRef.current = request;

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const data = await requestRef.current("/api/saved-jobs?track=all");

        if (active) {
          setJobs(Array.isArray(data.savedJobs) ? data.savedJobs : []);
        }
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    } // end load

    void load();

    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    const list = Array.isArray(jobs) ? jobs : [];

    const applied = list.filter((job) =>
      ["applied", "interview", "closed", "rejected"].includes(job.status)
    );
    const saved = list.filter((job) =>
      ["saved", "ready"].includes(job.status)
    );
    const dates = appliedDates(list);
    const weekAgo = Date.now() - 7 * 86400000;
    const thisWeek = applied.filter((job) => {
      const time = Date.parse(job.appliedAt || job.createdAt || "");
      return Number.isFinite(time) && time >= weekAgo;
    }).length;

    return {
      total: list.length,
      applied: applied.length,
      saved: saved.length,
      thisWeek,
      streak: streakDays(dates),
      days: lastSevenDays(dates),
      interviews: upcomingInterviews(list),
      recent: [...list]
        .sort(
          (a, b) =>
            Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0)
        )
        .slice(0, 5)
    };
  }, [jobs]);

  const skillCount = parseSkills(skillText).length;
  const years = String(yearsText || "").trim();

  return (
    <section aria-label="Dashboard" className="dashboard">
      <div className="results-header">
        <div>
          <p className="results-eyebrow">Dashboard</p>
          <h2 className="results-title">Your search at a glance</h2>
          <p className="results-subtitle">
            Applications, streaks, and interviews across every career track.
          </p>
        </div>
      </div>

      {loading && <p>Loading your dashboard...</p>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}

      {!loading && !error && (
        <>
          <div className="dash-stats">
            <div className="dash-stat">
              <span className="dash-stat-icon">
                <Briefcase size={18} aria-hidden="true" />
              </span>
              <strong>{stats.applied}</strong>
              <span>applications</span>
            </div>
            <div className="dash-stat">
              <span className="dash-stat-icon">
                <Flame size={18} aria-hidden="true" />
              </span>
              <strong>{stats.streak} day{stats.streak === 1 ? "" : "s"}</strong>
              <div className="dash-week" aria-label="Applications in the last 7 days">
                {stats.days.map((day) => (
                  <span
                    key={day.key}
                    className={`dash-day${day.applied ? " applied" : ""}${
                      day.today ? " today" : ""
                    }`}
                    title={`${day.label}${day.applied ? " — applied" : ""}`}
                  />
                ))}
              </div>
              <span>application streak</span>
            </div>
            <div className="dash-stat">
              <span className="dash-stat-icon">
                <Sparkles size={18} aria-hidden="true" />
              </span>
              <strong>
                {stats.thisWeek}/{WEEKLY_GOAL}
              </strong>
              <span>applications this week</span>
              <div
                className="dash-goal-bar"
                role="progressbar"
                aria-valuenow={stats.thisWeek}
                aria-valuemin={0}
                aria-valuemax={WEEKLY_GOAL}
              >
                <span
                  style={{
                    width: `${Math.min(100, (stats.thisWeek / WEEKLY_GOAL) * 100)}%`
                  }}
                />
              </div>
            </div>
            <div className="dash-stat">
              <span className="dash-stat-icon">
                <Save size={18} aria-hidden="true" />
              </span>
              <strong>{stats.saved}</strong>
              <span>jobs saved</span>
            </div>
            <div className="dash-stat">
              <span className="dash-stat-icon">
                <CalendarClock size={18} aria-hidden="true" />
              </span>
              <strong>{stats.interviews.length}</strong>
              <span>
                {stats.interviews.length === 1
                  ? "interview ahead"
                  : "interviews ahead"}
              </span>
            </div>
          </div>

          <div className="dash-grid">
            <section className="dash-card" aria-label="Profile summary">
              <h3>Profile — {trackLabel}</h3>
              <p>
                <strong>{skillCount}</strong> skills tracked
                {years && /^\d{1,2}$/.test(years)
                  ? ` · ${years} year${years === "1" ? "" : "s"} experience`
                  : ""}
              </p>
              <p className="fit-note">
                Match scores compare listings against these skills. Update them
                any time from the search page.
              </p>
              <div className="dash-actions">
                <button
                  type="button"
                  onClick={() => onChangePage("jobs")}
                >
                  Find jobs <ArrowRight size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => onChangePage("resume")}
                >
                  Resume evidence
                </button>
              </div>
            </section>

            <section className="dash-card" aria-label="Upcoming interviews">
              <h3>Upcoming interviews</h3>
              {stats.interviews.length === 0 ? (
                <p className="fit-note">
                  No interviews scheduled. Add interview rounds from the
                  Applications page.
                </p>
              ) : (
                <ul className="dash-interviews">
                  {stats.interviews.slice(0, 4).map(({ job, round, time }) => (
                    <li key={`${job._id}-${time}`}>
                      <strong>{job.title}</strong>
                      <span>
                        {job.company || "Company not listed"} ·{" "}
                        {TRACKS[job.track]?.label || job.track || ""}
                      </span>
                      <small>
                        {new Date(time).toLocaleString([], {
                          dateStyle: "medium",
                          timeStyle: "short"
                        })}
                        {round?.round ? ` · ${round.round}` : ""}
                      </small>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="dash-card" aria-label="Recent applications">
            <div className="dash-card-head">
              <h3>Recent applications</h3>
              <button
                type="button"
                className="secondary"
                onClick={() => onChangePage("applications")}
              >
                View all
              </button>
            </div>
            {stats.recent.length === 0 ? (
              <p className="fit-note">
                Nothing saved yet. Find a job and hit Save, or mark one done
                after applying.
              </p>
            ) : (
              <ul className="dash-recent">
                {stats.recent.map((job) => (
                  <li key={job._id}>
                    <div>
                      <strong>{job.title}</strong>
                      <span>
                        {job.company || "Company not listed"} ·{" "}
                        {TRACKS[job.track]?.label || job.track || ""}
                      </span>
                    </div>
                    <span className={`status-pill status-${job.status || "saved"}`}>
                      {STATUS_LABELS[job.status] || job.status || "Saved"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </section>
  );
} // end DashboardView
