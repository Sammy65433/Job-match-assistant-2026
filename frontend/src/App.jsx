import { useCallback, useEffect, useMemo, useState } from "react";

import "./App.css";
import { TRACKS, parseSkills } from "./tracks.js";
import ResumeBuilderView from "./components/ResumeBuilderView.jsx";
import ResumeComparison from "./ResumeComparison.jsx";
import LoginPage from "./LoginPage.jsx";
import { apiRequest } from "./api.js";
import { descriptionText } from "./descriptionText.js";
import AnswerLibraryView from "./components/AnswerLibraryView.jsx";
import ApplicationsView from "./components/ApplicationsView.jsx";
import AppSidebar from "./components/AppSidebar.jsx";
import CompanyView from "./components/CompanyView.jsx";
import CoverLetterView from "./components/CoverLetterView.jsx";
import DashboardView from "./components/DashboardView.jsx";
import ExploreView from "./components/ExploreView.jsx";
import FindJobsView from "./components/FindJobsView.jsx";
import PreviewJobView from "./components/PreviewJobView.jsx";
import { useAppliedListings } from "./hooks/useAppliedListings.js";
import { useDoneRecords } from "./hooks/useDoneRecords.js";
import { useSavedJobs } from "./hooks/useSavedJobs.js";
import { jobHighlightKey, listingDoneKey, matchesDoneRecord } from "./listingKeys.js";
import { similarJobs } from "./similarJobs.js";

const SESSION_EXPIRED_NOTICE =
  "Your session expired. Please sign in again.";

const AUTH_STORAGE_KEY = "job-match-assistant:auth";
const PAGE_STORAGE_KEY = "job-match-assistant:page";

const KNOWN_PAGES = new Set([
  "dashboard",
  "jobs",
  "explore",
  "preview",
  "applications",
  "resume",
  "cover",
  "builder",
  "library",
  "company"
]);

function readStoredPage() {
  try {
    const page = localStorage.getItem(PAGE_STORAGE_KEY);
    return KNOWN_PAGES.has(page) ? page : "dashboard";
  } catch {
    return "dashboard";
  }
} // end readStoredPage

function readStoredAuth() {
  try {
    const parsed = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || "null");
    if (parsed?.token && parsed?.user?.id) return parsed;
  } catch {
    // Ignore unreadable stored sessions.
  }
  return null;
} // end readStoredAuth

function storeAuth(nextAuth) {
  try {
    if (nextAuth?.token) {
      localStorage.setItem(
        AUTH_STORAGE_KEY,
        JSON.stringify({ token: nextAuth.token, user: nextAuth.user })
      );
    } else {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    }
  } catch {
    // Session still works for this visit if storage is unavailable.
  }
} // end storeAuth

function defaultSkillsByTrack() {
  return {
    software: TRACKS.software.defaultSkills,
    data: TRACKS.data.defaultSkills,
    audio: TRACKS.audio.defaultSkills,
    operations: TRACKS.operations.defaultSkills,
    "ai-audio": TRACKS["ai-audio"].defaultSkills,
    ai: TRACKS.ai.defaultSkills,
    "ai-engineer": TRACKS["ai-engineer"].defaultSkills,
    "gen-ai-engineer": TRACKS["gen-ai-engineer"].defaultSkills
  };
} // end defaultSkillsByTrack

function emptyResumeTextByTrack() {
  return {
    software: "",
    data: "",
    audio: "",
    operations: "",
    "ai-audio": "",
    ai: "",
    "ai-engineer": "",
    "gen-ai-engineer": ""
  };
} // end emptyResumeTextByTrack

function emptyYearsByTrack() {
  return Object.fromEntries(Object.keys(TRACKS).map((key) => [key, ""]));
} // end emptyYearsByTrack

export default function App() {
  const [page, setPage] = useState(readStoredPage);
  const [track, setTrack] = useState("software");
  const [coverTrack, setCoverTrack] = useState("software");
  const [auth, setAuth] = useState(readStoredAuth);
  const [sessionNotice, setSessionNotice] = useState("");
  const [selectedJob, setSelectedJob] = useState(null);
  const [highlightJobKey, setHighlightJobKey] = useState("");
  const [manualDoneIds, setManualDoneIds] = useState(() => new Set());
  const [offlineIds, setOfflineIds] = useState(() => new Set());
  const [skipRecords, setSkipRecords] = useState(() => ({}));
  const [viewedIds, setViewedIds] = useState(() => new Set());
  const [listingScores, setListingScores] = useState(() => ({}));

  const [skillsByTrack, setSkillsByTrack] = useState(defaultSkillsByTrack);
  const [yearsByTrack, setYearsByTrack] = useState(emptyYearsByTrack);
  const [resumeTextByTrack, setResumeTextByTrack] = useState(
    emptyResumeTextByTrack
  );

  const [remoteJobs, setRemoteJobs] = useState([]);
  const [remoteWarnings, setRemoteWarnings] = useState([]);
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [remoteError, setRemoteError] = useState("");
  const [remoteSearched, setRemoteSearched] = useState(false);
  const [remoteUpdatedAt, setRemoteUpdatedAt] = useState(null);
  const [remoteRefreshHours, setRemoteRefreshHours] = useState(null);

  const [mode, setMode] = useState("remote");
  const [area, setArea] = useState("newark");
  const [industry, setIndustry] = useState("");
  const [level, setLevel] = useState("");

  const [customMatch, setCustomMatch] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [coverPrefill, setCoverPrefill] = useState(null);
  const [builderPrefill, setBuilderPrefill] = useState(null);
  const [companyPrefill, setCompanyPrefill] = useState(null);

  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [description, setDescription] = useState("");
  const [requiredSkillText, setRequiredSkillText] = useState("");
  const [listingUrl, setListingUrl] = useState("");
  const [salaryText, setSalaryText] = useState("");
  const [jobSummary, setJobSummary] = useState("");
  const [enriching, setEnriching] = useState(false);
  const [appliedNow, setAppliedNow] = useState(false);
  const [sourceHint, setSourceHint] = useState("");

  const loadStoredUserState = useCallback((userId) => {
    if (!userId) {
      setManualDoneIds(new Set());
      setOfflineIds(new Set());
      setSkipRecords({});
      setViewedIds(new Set());
      setListingScores({});
      return;
    } // end if signed out

    try {
      const stored = JSON.parse(
        localStorage.getItem(`job-match-assistant:done:${userId}`) || "[]"
      );
      setManualDoneIds(
        new Set(Array.isArray(stored) ? stored.filter((item) => item) : [])
      );
    } catch {
      setManualDoneIds(new Set());
    }

    try {
      const stored = JSON.parse(
        localStorage.getItem(`job-match-assistant:offline:${userId}`) || "[]"
      );
      setOfflineIds(
        new Set(Array.isArray(stored) ? stored.filter((item) => item) : [])
      );
    } catch {
      setOfflineIds(new Set());
    }

    try {
      const stored = JSON.parse(
        localStorage.getItem(`job-match-assistant:skip:${userId}`) || "{}"
      );
      setSkipRecords(
        stored && typeof stored === "object" && !Array.isArray(stored)
          ? stored
          : {}
      );
    } catch {
      setSkipRecords({});
    }

    try {
      const stored = JSON.parse(
        localStorage.getItem(`job-match-assistant:viewed:${userId}`) || "[]"
      );
      setViewedIds(
        new Set(Array.isArray(stored) ? stored.filter((item) => item) : [])
      );
    } catch {
      setViewedIds(new Set());
    }

    try {
      const stored = JSON.parse(
        localStorage.getItem(`job-match-assistant:scores:${userId}`) || "{}"
      );
      setListingScores(
        stored && typeof stored === "object" && !Array.isArray(stored)
          ? stored
          : {}
      );
    } catch {
      setListingScores({});
    }

    try {
      const stored = JSON.parse(
        localStorage.getItem(`job-match-assistant:resume:${userId}`) || "{}"
      );
      if (stored && typeof stored === "object" && !Array.isArray(stored)) {
        setResumeTextByTrack((current) => ({
          ...current,
          ...Object.fromEntries(
            Object.entries(stored).map(([key, value]) => [
              key,
              typeof value === "string" ? value : ""
            ])
          )
        }));
      }
    } catch {
      // Keep the empty defaults when stored resume text is unreadable.
    }

    try {
      const stored = JSON.parse(
        localStorage.getItem(`job-match-assistant:skills:${userId}`) || "{}"
      );
      if (stored && typeof stored === "object" && !Array.isArray(stored)) {
        setSkillsByTrack((current) => ({
          ...current,
          ...Object.fromEntries(
            Object.entries(stored).map(([key, value]) => [
              key,
              typeof value === "string" ? value : ""
            ])
          )
        }));
      }
    } catch {
      // Keep the default skills when stored text is unreadable.
    }

    try {
      const stored = localStorage.getItem(
        `job-match-assistant:highlight:${userId}`
      );
      setHighlightJobKey(typeof stored === "string" ? stored : "");
    } catch {
      setHighlightJobKey("");
    }

    try {
      const stored = JSON.parse(
        localStorage.getItem(`job-match-assistant:years:${userId}`) || "{}"
      );
      if (stored && typeof stored === "object" && !Array.isArray(stored)) {
        setYearsByTrack((current) => ({
          ...current,
          ...Object.fromEntries(
            Object.entries(stored).map(([key, value]) => [
              key,
              typeof value === "string" ? value : ""
            ])
          )
        }));
      }
    } catch {
      // Keep empty years when stored text is unreadable.
    }
  }, []);

  const changeAuth = useCallback((nextAuth, notice = "") => {
    storeAuth(nextAuth);
    setAuth(nextAuth);
    setSessionNotice(notice);
    setFormError("");
    setResumeTextByTrack(emptyResumeTextByTrack());
    setSkillsByTrack(defaultSkillsByTrack());
    setYearsByTrack(emptyYearsByTrack());
    setCustomMatch(null);
    setTitle("");
    setCompany("");
    setDescription("");
    setRequiredSkillText("");
    setListingUrl("");
    setSalaryText("");
    setAppliedNow(false);
    setSourceHint("");
    setCoverPrefill(null);
    setCompanyPrefill(null);
    setSelectedJob(null);
    setHighlightJobKey("");
    setPage("dashboard");
    loadStoredUserState(nextAuth?.user?.id);
  }, [loadStoredUserState]);

  /* Google redirect sign-in returns to /#jobauth=<session>. Pick it up once
   * on load, store the session, and strip the fragment from the URL. */
  useEffect(() => {
    const hash = window.location.hash || "";

    if (hash.startsWith("#jobauth=")) {
      try {
        const session = JSON.parse(
          decodeURIComponent(hash.slice("#jobauth=".length))
        );

        if (session?.token && session?.user?.id) {
          changeAuth(session);
        }
      } catch {
        setSessionNotice("Google sign-in did not complete. Try again.");
      }

      window.history.replaceState(null, "", window.location.pathname);
      return;
    }

    const authError = new URLSearchParams(window.location.search).get(
      "auth_error"
    );

    if (authError) {
      setSessionNotice(
        `Google sign-in failed (${authError}). Try again or use email and password.`
      );
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, [changeAuth]);

  useEffect(() => {
    loadStoredUserState(auth?.user?.id);
  }, [auth?.user?.id, loadStoredUserState]);

  useEffect(() => {
    setCoverTrack(track);
  }, [track]);

  useEffect(() => {
    try {
      localStorage.setItem(PAGE_STORAGE_KEY, page);
    } catch {
      // Page preference still applies for this session.
    }
  }, [page]);

  const handleSessionExpired = useCallback(() => {
    changeAuth(null, SESSION_EXPIRED_NOTICE);
  }, [changeAuth]);

  useEffect(() => {
    const stored = readStoredAuth();

    if (!stored?.token) return;

    let cancelled = false;

    apiRequest("/api/auth/me", {}, stored.token)
      .then((data) => {
        if (cancelled) return;

        setAuth((current) =>
          current?.token === stored.token
            ? {
                token: stored.token,
                user: data?.user || stored.user
              }
            : current
        );
      })
      .catch((error) => {
        if (cancelled) return;

        if (error.status === 401 || error.status === 403) {
          storeAuth(null);
          setAuth((current) =>
            current?.token === stored.token ? null : current
          );
        }
        // Network failures keep the stored session; the next request
        // will surface the real connectivity problem.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const token = auth?.token ?? null;
  const [markerRefresh, setMarkerRefresh] = useState(0);

  const {
    savedJobs,
    setSavedJobs,
    loading: savedJobsLoading,
    error: savedJobsError,
    setError: setSavedJobsError
  } = useSavedJobs({
    enabled: page === "applications",
    track,
    token,
    onSessionExpired: handleSessionExpired
  });

  const appliedListingIds = useAppliedListings({
    enabled: page === "jobs",
    track,
    token,
    refreshKey: markerRefresh
  });

  const appliedListingIdsAll = useAppliedListings({
    enabled: page === "explore",
    track: "all",
    token,
    refreshKey: markerRefresh
  });

  const doneRecords = useDoneRecords({
    enabled: page === "jobs",
    track,
    token,
    refreshKey: markerRefresh
  });

  const doneStorageKey = auth?.user?.id
    ? `job-match-assistant:done:${auth.user.id}`
    : "";

  const offlineStorageKey = auth?.user?.id
    ? `job-match-assistant:offline:${auth.user.id}`
    : "";

  const skipStorageKey = auth?.user?.id
    ? `job-match-assistant:skip:${auth.user.id}`
    : "";

  const viewedStorageKey = auth?.user?.id
    ? `job-match-assistant:viewed:${auth.user.id}`
    : "";

  const scoresStorageKey = auth?.user?.id
    ? `job-match-assistant:scores:${auth.user.id}`
    : "";

  const resumeStorageKey = auth?.user?.id
    ? `job-match-assistant:resume:${auth.user.id}`
    : "";

  const skillsStorageKey = auth?.user?.id
    ? `job-match-assistant:skills:${auth.user.id}`
    : "";

  const highlightStorageKey = auth?.user?.id
    ? `job-match-assistant:highlight:${auth.user.id}`
    : "";

  const yearsStorageKey = auth?.user?.id
    ? `job-match-assistant:years:${auth.user.id}`
    : "";

  useEffect(() => {
    if (!resumeStorageKey) return;

    try {
      localStorage.setItem(resumeStorageKey, JSON.stringify(resumeTextByTrack));
    } catch {
      // Resume text still applies for this session if storage is unavailable.
    }
  }, [resumeStorageKey, resumeTextByTrack]);

  useEffect(() => {
    if (!skillsStorageKey) return;

    try {
      localStorage.setItem(skillsStorageKey, JSON.stringify(skillsByTrack));
    } catch {
      // Skills still apply for this session if storage is unavailable.
    }
  }, [skillsStorageKey, skillsByTrack]);

  useEffect(() => {
    if (!highlightStorageKey) return;

    try {
      if (highlightJobKey) {
        localStorage.setItem(highlightStorageKey, highlightJobKey);
      } else {
        localStorage.removeItem(highlightStorageKey);
      }
    } catch {
      // Highlight still applies for this session if storage is unavailable.
    }
  }, [highlightStorageKey, highlightJobKey]);

  useEffect(() => {
    if (!yearsStorageKey) return;

    try {
      localStorage.setItem(yearsStorageKey, JSON.stringify(yearsByTrack));
    } catch {
      // Years still apply for this session if storage is unavailable.
    }
  }, [yearsStorageKey, yearsByTrack]);

  function persistListingScores(next) {
    setListingScores(next);

    if (!scoresStorageKey) return;

    try {
      const entries = Object.entries(next)
        .sort((a, b) => (b[1]?.scoredAt || 0) - (a[1]?.scoredAt || 0))
        .slice(0, 300);

      localStorage.setItem(scoresStorageKey, JSON.stringify(Object.fromEntries(entries)));
    } catch {
      // Scores still apply for this session if storage is unavailable.
    }
  } // end persistListingScores

  function updateJobScore(job, result) {
    const key = listingDoneKey(job);

    if (!key || typeof result?.matchScore !== "number") return;

    const payload = {
      matchScore: result.matchScore,
      matchedSkills: Array.isArray(result.matchedSkills) ? result.matchedSkills : [],
      missingSkills: Array.isArray(result.missingSkills) ? result.missingSkills : [],
      track,
      scoredAt: Date.now()
    };

    persistListingScores({ ...listingScores, [key]: payload });

    setRemoteJobs((current) =>
      current.map((item) =>
        listingDoneKey(item) === key ? { ...item, ...payload } : item
      )
    );
  } // end updateJobScore

  function toggleDoneJob(job) {
    const key = listingDoneKey(job);

    if (!key || !doneStorageKey) return;

    const markingDone = !manualDoneIds.has(key);

    setManualDoneIds((current) => {
      const next = new Set(current);

      if (next.has(key)) next.delete(key);
      else next.add(key);

      try {
        localStorage.setItem(doneStorageKey, JSON.stringify([...next]));
      } catch {
        // The badge still works for this session if storage is unavailable.
      }

      return next;
    });

    void syncDoneApplication(job, key, markingDone);
  } // end toggleDoneJob

  async function syncDoneApplication(job, key, applied) {
    if (!token) return;

    try {
      const data = await request(
        `/api/saved-jobs?track=${encodeURIComponent(track)}`,
        {}
      );
      const jobs = Array.isArray(data.savedJobs) ? data.savedJobs : [];
      const existing = jobs.find(
        (item) =>
          item.source &&
          item.sourceJobId &&
          `${item.source}:${item.sourceJobId}` === key
      );

      const patchStatus = async (savedJob, status) => {
        const updated = await request(
          `/api/saved-jobs/${encodeURIComponent(savedJob._id)}/status`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status })
          }
        );

        setSavedJobs((current) =>
          current.map((item) =>
            item._id === savedJob._id ? updated.savedJob : item
          )
        );
      }; // end patchStatus

      if (applied) {
        if (existing) {
          if (existing.status === "saved" || existing.status === "ready") {
            await patchStatus(existing, "applied");
          }
        } else if (job.source && job.id) {
          const created = await request("/api/saved-jobs/from-listing", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              track,
              title: String(job.title || "").trim().slice(0, 150),
              company: String(job.company || "Company not listed")
                .trim()
                .slice(0, 150),
              description: descriptionText(job.description || "").slice(0, 10000),
              source: job.source,
              sourceJobId: String(job.id).slice(0, 200),
              url: job.url,
              salary: String(job.salary || "").slice(0, 300),
              matchScore: typeof job.matchScore === "number" ? job.matchScore : null,
              matchedSkills: job.matchedSkills || [],
              missingSkills: job.missingSkills || [],
              deadline: String(job.deadline || "").slice(0, 100),
              applied: true
            })
          });

          setSavedJobs((current) =>
            current.some((item) => item._id === created.savedJob._id)
              ? current
              : [created.savedJob, ...current]
          );
        } else {
          return;
        }
      } else if (existing && existing.status === "applied") {
        await patchStatus(existing, "saved");
      }

      setMarkerRefresh((count) => count + 1);
    } catch (error) {
      setFormError(`Could not update Saved jobs: ${error.message}`);
    }
  } // end syncDoneApplication

  function toggleOfflineJob(job) {
    const key = listingDoneKey(job);

    if (!key || !offlineStorageKey) return;

    setOfflineIds((current) => {
      const next = new Set(current);

      if (next.has(key)) next.delete(key);
      else next.add(key);

      try {
        localStorage.setItem(offlineStorageKey, JSON.stringify([...next]));
      } catch {
        // The marker still works for this session if storage is unavailable.
      }

      return next;
    });
  } // end toggleOfflineJob

  function setSkipJob(job, reason) {
    const key = listingDoneKey(job);

    if (!key || !skipStorageKey) return;

    setSkipRecords((current) => {
      const next = { ...current };

      if (reason) next[key] = reason;
      else delete next[key];

      try {
        localStorage.setItem(skipStorageKey, JSON.stringify(next));
      } catch {
        // The marker still works for this session if storage is unavailable.
      }

      return next;
    });
  } // end setSkipJob

  const doneReasonsByListing = useMemo(() => {
    const reasons = new Map();
    const letters = doneRecords.letters || [];
    const profiles = doneRecords.profiles || [];

    for (const job of remoteJobs) {
      const key = listingDoneKey(job);
      if (!key) continue;

      const found = [];

      if (appliedListingIds.has(key)) {
        found.push("Applied, marked by me");
      }

      if (manualDoneIds.has(key)) {
        found.push("Marked done by you");
      }

      if (letters.some((letter) => matchesDoneRecord(job, letter))) {
        found.push("Cover letter draft saved");
      }

      if (profiles.some((profile) => matchesDoneRecord(job, profile))) {
        found.push("Company interview prep saved");
      }

      reasons.set(key, found);
    } // end for listings

    return reasons;
  }, [remoteJobs, appliedListingIds, manualDoneIds, doneRecords]);

  const savedStatusByKey = useMemo(() => {
    const map = new Map();

    for (const job of savedJobs) {
      if (job?.source && job?.sourceJobId) {
        map.set(
          `${job.source}:${job.sourceJobId}`,
          job.status || "saved"
        );
      }
    }

    return map;
  }, [savedJobs]);

  const similarListings = useMemo(
    () => similarJobs(remoteJobs, selectedJob, 5),
    [remoteJobs, selectedJob]
  );

  const skillText = skillsByTrack[track];
  const yearsText = yearsByTrack[track] || "";

  /* Sent as a sentinel skill ("experience:N") so the scorer can compare the
   * listing's years ask against the applicant's declared years.
   */
  function skillsWithYears(text = skillText) {
    const years = String(yearsText).trim();

    return [text, years && /^\d{1,2}$/.test(years) ? `experience:${years}` : ""]
      .filter(Boolean)
      .join(",");
  } // end skillsWithYears

  async function request(path, options = {}) {
    const isPrivate =
      path.startsWith("/api/saved-jobs") ||
      path.startsWith("/api/apply") ||
      path.startsWith("/api/resume/") ||
      path.startsWith("/api/cover-letters") ||
      path.startsWith("/api/resume-drafts") ||
      path.startsWith("/api/fit-explainer") ||
      path.startsWith("/api/job-insights") ||
      path.startsWith("/api/job-import") ||
      path.startsWith("/api/library-answers") ||
      path.startsWith("/api/companies") ||
      path.startsWith("/api/matches/");

    if (isPrivate && !token) {
      throw new Error("Sign in to use this feature.");
    } // end if no token

    try {
      return await apiRequest(path, options, isPrivate ? token : null);
    } catch (error) {
      if (isPrivate && error.status === 401) {
        changeAuth(null, SESSION_EXPIRED_NOTICE);
      } // end if expired
      throw error;
    } // end try/catch
  } // end request

  function post(path, body) {
    return request(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
  }

  function clearResults() {
    setSelectedJob(null);
    setRemoteJobs([]);
    setRemoteWarnings([]);
    setRemoteError("");
    setRemoteSearched(false);
    setRemoteUpdatedAt(null);
    setRemoteRefreshHours(null);
  } // end clearResults

  function changeTrack(nextTrack) {
    setTrack(nextTrack);
    setMode(TRACKS[nextTrack].modes[0]);
    clearResults();
  } // end changeTrack

  function changeMode(nextMode) {
    setMode(nextMode);
    clearResults();
  } // end changeMode

  function changeArea(nextArea) {
    setArea(nextArea);
    clearResults();
  } // end changeArea

  function changeIndustry(nextIndustry) {
    setIndustry(nextIndustry);
    clearResults();
  } // end changeIndustry

  function changeLevel(nextLevel) {
    setLevel(nextLevel);
    clearResults();
  } // end changeLevel

  function jobsUrl() {
    const skills = encodeURIComponent(skillsWithYears());
    const filters = `industry=${encodeURIComponent(industry)}&level=${encodeURIComponent(level)}`;
    const where = `area=${encodeURIComponent(area)}`;
    const which = `track=${encodeURIComponent(track)}`;

    if (track === "audio") {
      return `/api/discover/audio?${where}&mode=${encodeURIComponent(mode)}&skills=${skills}&${filters}`;
    } // end if audio

    if (mode === "hybrid" || mode === "in-person") {
      return `/api/discover/hybrid?${which}&${where}&mode=${encodeURIComponent(mode)}&skills=${skills}&${filters}`;
    } // end if local

    return `/api/discover/remote?${which}&skills=${skills}&${filters}`;
  } // end jobsUrl

  async function loadRemoteJobs() {
    setRemoteLoading(true);
    clearResults();

    try {
      const data = await request(jobsUrl());
      const jobs = Array.isArray(data.jobs) ? data.jobs : [];

      setRemoteJobs(
        jobs.map((job) => {
          const stored = listingScores[listingDoneKey(job)];

          return stored &&
            stored.track === track &&
            typeof job.matchScore !== "number"
            ? { ...job, ...stored }
            : job;
        })
      );
      setRemoteWarnings(Array.isArray(data.errors) ? data.errors : []);
      setRemoteUpdatedAt(data.updatedAt || null);
      setRemoteRefreshHours(
        typeof data.ttlHours === "number" ? data.ttlHours : null
      );
    } catch (error) {
      setRemoteError(error.message);
    } finally {
      setRemoteLoading(false);
      setRemoteSearched(true);
    }
  } // end loadRemoteJobs

  function findRealJobs(event) {
    event.preventDefault();
    void loadRemoteJobs();
    document.getElementById("job-results")?.scrollIntoView();
  } // end findRealJobs

  async function previewCustomJob(event) {
    event.preventDefault();

    const skills = parseSkills(skillsWithYears());
    const requiredSkills = parseSkills(requiredSkillText);

    if (!skills.length || !requiredSkills.length) {
      setFormError("Enter your skills and the job's required skills.");
      return;
    }

    setPreviewLoading(true);
    setFormError("");
    setCustomMatch(null);

    try {
      const data = await post("/api/matches/custom", {
        track,
        skills,
        title,
        company,
        description: description.slice(0, 10000),
        requiredSkills
      });
      setCustomMatch(data.match);
    } catch (error) {
      setFormError(error.message);
    } finally {
      setPreviewLoading(false);
    }
  } // end previewCustomJob

  /* AI enrich: Gemini summarizes the listing, extracts salary + clean required
   * skills, and the matcher grades it — fills the form and the score at once. */
  async function enrichJob(fields = null) {
    const useTitle = fields?.title ?? title;
    const useCompany = fields?.company ?? company;
    const useDescription = fields?.description ?? description;

    const skills = parseSkills(skillsWithYears());

    if (!skills.length || !useTitle.trim() || !useDescription.trim()) {
      setFormError("Fill in the job title and description before enriching.");
      return;
    }

    setEnriching(true);
    setFormError("");

    try {
      const data = await post("/api/matches/enrich", {
        track,
        skills,
        title: useTitle.trim().slice(0, 150),
        company: String(useCompany || "").trim().slice(0, 150) || "Not specified",
        description: useDescription.trim().slice(0, 10000)
      });

      if (data.summary) setJobSummary(data.summary);
      if (data.salary) setSalaryText(data.salary);
      if (data.requiredSkills?.length) {
        setRequiredSkillText(data.requiredSkills.join(", "));
      }
      if (data.match) setCustomMatch(data.match);
    } catch (error) {
      setFormError(error.message);
    } finally {
      setEnriching(false);
    }
  } // end enrichJob

  async function saveJob() {
    const requiredSkills = parseSkills(requiredSkillText);

    if (
      !title.trim() ||
      !company.trim() ||
      !description.trim() ||
      !requiredSkills.length
    ) {
      setFormError("Complete the pasted-job form before saving.");
      return;
    }

    setSaving(true);
    setFormError("");

    try {
      const data = await post("/api/saved-jobs", {
        track,
        title,
        company,
        description: description.slice(0, 10000),
        requiredSkills,
        matchScore: typeof customMatch?.score === "number" ? customMatch.score : null,
        matchedSkills: customMatch?.matchedSkills || [],
        missingSkills: customMatch?.missingSkills || [],
        summary: jobSummary,
        source: sourceHint || "Manual",
        url: listingUrl,
        salary: salaryText,
        applied: appliedNow
      });

      setSavedJobs((current) => [data.savedJob, ...current]);
      setCustomMatch(null);
      setTitle("");
      setCompany("");
      setDescription("");
      setRequiredSkillText("");
      setListingUrl("");
      setSalaryText("");
      setJobSummary("");
      setAppliedNow(false);
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSaving(false);
    }
  } // end saveJob

  async function saveListing(job, listingTrack) {
    if (!job.url || !job.source || !job.id) {
      throw new Error("This listing is missing a source link.");
    }

    const data = await post("/api/saved-jobs/from-listing", {
      track: listingTrack,
      title: String(job.title || "").trim().slice(0, 150),
      company: String(job.company || "Company not listed").trim().slice(0, 150),
      description: descriptionText(job.description || "").slice(0, 10000),
      source: job.source,
      sourceJobId: String(job.id).slice(0, 200),
      url: job.url,
      salary: String(job.salary || "").slice(0, 300),
      matchScore: typeof job.matchScore === "number" ? job.matchScore : null,
      matchedSkills: job.matchedSkills || [],
      missingSkills: job.missingSkills || [],
      deadline: String(job.deadline || "").slice(0, 100)
    });

    if (listingTrack === track) {
      setSavedJobs((current) =>
        current.some((saved) => saved._id === data.savedJob._id)
          ? current
          : [data.savedJob, ...current]
      );
    }

    return data.savedJob;
  } // end saveListing

  function markJobViewed(job) {
    const key = listingDoneKey(job);

    if (!key || !viewedStorageKey) return;

    setViewedIds((current) => {
      if (current.has(key)) return current;

      const next = new Set(current);
      next.add(key);

      try {
        localStorage.setItem(viewedStorageKey, JSON.stringify([...next]));
      } catch {
        // The marker still works for this session if storage is unavailable.
      }

      return next;
    });
  } // end markJobViewed

  async function applyListing(job, _listingTrack) {
    markJobViewed(job);

    if (!job.url || !job.source || !job.id) {
      throw new Error("This listing is missing a source link.");
    } // end if missing

    const result = await post("/api/apply", {
      source: job.source,
      sourceJobId: String(job.id).slice(0, 200),
      url: job.url,
      title: String(job.title || "").trim().slice(0, 150),
      description: descriptionText(job.description || "").slice(0, 10000)
    }); // end post

    setMarkerRefresh((count) => count + 1);
    return result;
  } // end applyListing

  async function updateStatus(jobId, status, details = {}) {
    setSavedJobsError("");

    try {
      const data = await request(
        `/api/saved-jobs/${encodeURIComponent(jobId)}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status, ...details })
        }
      );

      setSavedJobs((current) =>
        current.map((job) => (job._id === jobId ? data.savedJob : job))
      );
    } catch (error) {
      setSavedJobsError(error.message);
    }
  } // end updateStatus

  async function updateInterviews(jobId, interviews) {
    setSavedJobsError("");

    try {
      const data = await request(
        `/api/saved-jobs/${encodeURIComponent(jobId)}/interviews`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ interviews })
        }
      );

      setSavedJobs((current) =>
        current.map((job) => (job._id === jobId ? data.savedJob : job))
      );
    } catch (error) {
      setSavedJobsError(error.message);
    }
  } // end updateInterviews

  /* Haystack-style skill chips: clicking a missing skill adds it to the
   * profile, clicking a matched one removes the closest matching entry.
   * Skills covered only through aliases/implied roles have no literal entry
   * to remove, so those clicks are a no-op.
   */
  function toggleProfileSkill(skill, have) {
    const key = String(skill || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");

    if (!key) return;

    const norm = (value) =>
      String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
    const current = parseSkills(skillText);
    const index = current.findIndex((item) => {
      const cleaned = norm(item);

      if (cleaned === key) return true;
      if (cleaned.length < 3 || key.length < 3) return false;

      return cleaned.includes(key) || key.includes(cleaned);
    });

    let next;

    if (have) {
      if (index === -1) return;
      next = current.filter((_, i) => i !== index);
    } else {
      if (index !== -1) return;
      next = [...current, String(skill).trim().slice(0, 100)];
    } // end if have

    setSkillsByTrack((currentSkills) => ({
      ...currentSkills,
      [track]: next.join(", ")
    }));
  } // end toggleProfileSkill

  function editSkills() {
    setPage("jobs");

    // The skills textarea lives in the search form on the jobs page; wait for
    // the view to render before scrolling to it.
    window.setTimeout(() => {
      const field = document.getElementById("skills");

      if (!field) return;

      field.scrollIntoView({ behavior: "smooth", block: "center" });
      field.focus();
    }, 80);
  } // end editSkills

  function researchCompany(job) {
    setCompanyPrefill({
      company: String(job?.company || "").trim().slice(0, 150),
      jobTitle: String(job?.title || "").trim().slice(0, 150),
      jobDescription: descriptionText(job?.description || "").slice(0, 15000),
      notice: "Company info carried over from a job listing."
    });
    setPage("company");
  } // end researchCompany

  function writeCoverLetter(job) {
    setHighlightJobKey(jobHighlightKey(job));
    setCoverPrefill({
      company: String(job.company || "").trim().slice(0, 150),
      role: String(job.title || "").trim().slice(0, 150),
      jobDescription: descriptionText(job.description || "").slice(0, 15000)
    });
    setPage("cover");
  } // end writeCoverLetter

  function writeResumeBuilder(job) {
    setHighlightJobKey(jobHighlightKey(job));
    setBuilderPrefill({
      company: String(job.company || "").trim().slice(0, 150),
      role: String(job.title || "").trim().slice(0, 150),
      jobDescription: descriptionText(job.description || "").slice(0, 15000)
    });
    setPage("builder");
  } // end writeResumeBuilder

  function openCompanyFromCover(draft) {
    setCoverPrefill(draft);
    setCompanyPrefill({
      company: draft.company,
      website: "",
      notes: "",
      jobTitle: draft.role,
      jobDescription: draft.jobDescription,
      profile: draft.profile,
      notice: "Company and job info carried over from your cover letter."
    });
    setPage("company");
  } // end openCompanyFromCover

  function backToCoverFromCompany(draft) {
    setCoverPrefill((current) => ({
      ...(current || {}),
      company: current?.company || draft.company,
      role: current?.role || draft.role,
      jobDescription: current?.jobDescription || draft.jobDescription,
      profile: current?.profile || draft.profile,
      notice: draft.notice
    }));
    setPage("cover");
  } // end backToCoverFromCompany

  function showSimilarJobs(job) {
    setSelectedJob(job);

    // The matches render in the sidebar's Similar Jobs section, which can be
    // off-screen — bring it into view so the click has visible feedback.
    requestAnimationFrame(() => {
      document
        .querySelector(".sidebar-similar")
        ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  } // end showSimilarJobs

  function openPreviewFromBoard(boardName) {
    setTitle("");
    setCompany("");
    setDescription("");
    setRequiredSkillText("");
    setCustomMatch(null);
    setListingUrl("");
    setSalaryText("");
    setAppliedNow(false);
    setSourceHint(String(boardName || "External job board").slice(0, 50));
    setFormError("");
    setPage("preview");
  } // end openPreviewFromBoard

  if (!auth) {
    return (
      <LoginPage
        request={(path, options) => apiRequest(path, options)}
        onAuthenticated={changeAuth}
        notice={sessionNotice}
      />
    );
  }

  return (
    <main className="page">
      <div className="app-shell">
        <AppSidebar
          page={page}
          onChangePage={setPage}
          onSignOut={() => changeAuth(null)}
          email={auth.user.email}
          track={track}
          onTrackChange={changeTrack}
          selectedJob={selectedJob}
          similarListings={similarListings}
          onSelectJob={setSelectedJob}
          onClearSelected={() => setSelectedJob(null)}
        />

        <div className="app-content">
          {page === "dashboard" && (
            <DashboardView
              request={request}
              track={track}
              trackLabel={TRACKS[track].label}
              skillText={skillText}
              yearsText={yearsText}
              onChangePage={setPage}
            />
          )}

          {page !== "dashboard" && (
          <p>
            Find real listings, review requirements, and track jobs you save.
            Discovery results are not verified resume matches.
          </p>
          )}

          {page === "jobs" && (
        <FindJobsView
          track={track}
          mode={mode}
          area={area}
          industry={industry}
          level={level}
          skillText={skillText}
          loading={remoteLoading}
          jobs={remoteJobs}
          warnings={remoteWarnings}
          error={remoteError}
          searched={remoteSearched}
          updatedAt={remoteUpdatedAt}
          refreshHours={remoteRefreshHours}
          doneReasonsByListing={doneReasonsByListing}
          savedStatusByKey={savedStatusByKey}
          manualDoneIds={manualDoneIds}
          offlineIds={offlineIds}
          skipRecords={skipRecords}
          viewedIds={viewedIds}
          canMarkDone={Boolean(auth)}
          onMarkViewed={markJobViewed}
          onToggleDone={toggleDoneJob}
          onToggleOffline={toggleOfflineJob}
          onSkipJob={setSkipJob}
          onShowSimilar={showSimilarJobs}
          onJobScored={updateJobScore}
          onSkillChange={(text) =>
            setSkillsByTrack((current) => ({
              ...current,
              [track]: text
            }))
          }
          onModeChange={changeMode}
          onAreaChange={changeArea}
          onIndustryChange={changeIndustry}
          onLevelChange={changeLevel}
          onSubmit={findRealJobs}
          onSave={saveListing}
          onApply={applyListing}
          onAddFoundJob={openPreviewFromBoard}
          onWriteCoverLetter={writeCoverLetter}
          onWriteResume={writeResumeBuilder}
          onEditSkills={editSkills}
          onResearchCompany={researchCompany}
          onToggleSkill={toggleProfileSkill}
          highlightJobKey={highlightJobKey}
          onHighlightDone={() => setHighlightJobKey("")}
          yearsText={yearsText}
          onYearsChange={(text) =>
            setYearsByTrack((current) => ({
              ...current,
              [track]: text
            }))
          }
          resumeText={resumeTextByTrack[track]}
          request={request}
        />
      )}

      {page === "explore" && (
        <ExploreView
          request={request}
          track={track}
          mode={mode}
          resumeText={resumeTextByTrack[track]}
          skillText={skillText}
          appliedListingIds={appliedListingIdsAll}
          manualDoneIds={manualDoneIds}
          offlineIds={offlineIds}
          skipRecords={skipRecords}
          viewedIds={viewedIds}
          canMarkDone={Boolean(auth)}
          onMarkViewed={markJobViewed}
          onToggleDone={toggleDoneJob}
          onToggleOffline={toggleOfflineJob}
          onSkipJob={setSkipJob}
          onSave={saveListing}
          onApply={applyListing}
          onResearchCompany={researchCompany}
          onChangePage={setPage}
        />
      )}

      {page === "preview" && (
        <PreviewJobView
          track={track}
          title={title}
          company={company}
          description={description}
          requiredSkillText={requiredSkillText}
          previewLoading={previewLoading}
          saving={saving}
          formError={formError}
          customMatch={customMatch}
          resumeText={resumeTextByTrack[track]}
          skillText={skillText}
          listingUrl={listingUrl}
          salaryText={salaryText}
          appliedNow={appliedNow}
          sourceHint={sourceHint}
          jobSummary={jobSummary}
          enriching={enriching}
          request={request}
          onTitleChange={setTitle}
          onCompanyChange={setCompany}
          onDescriptionChange={setDescription}
          onRequiredSkillChange={setRequiredSkillText}
          onListingUrlChange={setListingUrl}
          onSalaryChange={setSalaryText}
          onAppliedChange={setAppliedNow}
          onSubmit={previewCustomJob}
          onSave={saveJob}
          onEnrich={enrichJob}
          onEditSkills={editSkills}
        />
      )}

      {page === "resume" && (
        <ResumeComparison
          key={track}
          trackId={track}
          trackLabel={TRACKS[track].label}
          request={request}
          resumeText={resumeTextByTrack[track]}
          onResumeTextChange={(text) =>
            setResumeTextByTrack((current) => ({
              ...current,
              [track]: text
            }))
          }
        />
      )}

      {page === "cover" && (
        <CoverLetterView
          track={coverTrack}
          trackLabel={TRACKS[coverTrack].label}
          onTrackChange={setCoverTrack}
          request={request}
          resumeText={resumeTextByTrack[coverTrack]}
          onResumeTextChange={(text) =>
            setResumeTextByTrack((current) => ({
              ...current,
              [coverTrack]: text
            }))
          }
          prefill={coverPrefill}
          onPrefillApplied={() => setCoverPrefill(null)}
          onUseForInterviews={openCompanyFromCover}
        />
      )}

      {page === "builder" && (
        <ResumeBuilderView
          track={track}
          trackLabel={TRACKS[track].label}
          request={request}
          resumeText={resumeTextByTrack[track]}
          onResumeTextChange={(text) =>
            setResumeTextByTrack((current) => ({
              ...current,
              [track]: text
            }))
          }
          prefill={builderPrefill}
          onPrefillApplied={() => setBuilderPrefill(null)}
        />
      )}

      {page === "company" && (
        <CompanyView
          track={track}
          trackLabel={TRACKS[track].label}
          request={request}
          resumeText={resumeTextByTrack[track]}
          onResumeTextChange={(text) =>
            setResumeTextByTrack((current) => ({ ...current, [track]: text }))
          }
          prefill={companyPrefill}
          onPrefillApplied={() => setCompanyPrefill(null)}
          onBackToCover={backToCoverFromCompany}
        />
      )}

      {page === "library" && (
        <AnswerLibraryView request={request} />
      )}

      {page === "applications" && (
        <ApplicationsView
          track={track}
          savedJobs={savedJobs}
          loading={savedJobsLoading}
          error={savedJobsError}
          resumeText={resumeTextByTrack[track]}
          skillText={skillText}
          request={request}
          onStatusChange={updateStatus}
          onInterviewsChange={updateInterviews}
          onWriteCoverLetter={writeCoverLetter}
          onWriteResume={writeResumeBuilder}
          onEditSkills={editSkills}
          onResearchCompany={researchCompany}
          onError={setSavedJobsError}
          doneKeys={manualDoneIds}
        />
        )}
        </div>
      </div>
    </main>
  );
}
