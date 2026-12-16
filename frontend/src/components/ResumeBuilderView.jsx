import { useEffect, useRef, useState } from "react";
import { Copy, Download, FileText, Trash2 } from "lucide-react";

import { DEFAULT_PROFILE } from "../profileDefaults.js";
import { starterTextFor } from "../resumeStarters.js";

const MAX_COMPANY_LENGTH = 150;
const MAX_ROLE_LENGTH = 150;
const MAX_JOB_LENGTH = 15000;
const MAX_RESUME_LENGTH = 20000;
const MAX_DRAFT_LENGTH = 12000;

const EMPHASIS_OPTIONS = [
  ["audio", "Audio engineering"],
  ["software", "Software engineering"],
  ["data", "Data & analytics"],
  ["ai", "AI / machine learning"],
  ["operations", "Operations"]
];

function safeName(value) {
  return String(value || "tailored-resume")
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
} // end safeName

function formatDate(value) {
  if (!value) return "";

  return new Date(value).toLocaleDateString([], { dateStyle: "medium" });
} // end formatDate

function contactHeader(profile) {
  return [
    profile.fullName,
    [profile.email, profile.phone].filter(Boolean).join(" · "),
    profile.location,
    profile.links
  ]
    .filter((line) => line && line.trim())
    .join("\n");
} // end contactHeader

export default function ResumeBuilderView({
  track,
  trackLabel,
  request,
  resumeText,
  onResumeTextChange,
  prefill,
  onPrefillApplied
}) {
  const [company, setCompany] = useState(() => prefill?.company || "");
  const [role, setRole] = useState(() => prefill?.role || "");
  const [jobDescription, setJobDescription] = useState(
    () => prefill?.jobDescription || ""
  );
  const [profile, setProfile] = useState(() => ({
    ...DEFAULT_PROFILE,
    ...(prefill?.profile || {})
  }));

  const [draftsState, setDraftsState] = useState({
    track,
    items: [],
    loading: true,
    error: ""
  });
  const [draftId, setDraftId] = useState("");
  const [resume, setResume] = useState("");
  const [emphasis, setEmphasis] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(() =>
    prefill
      ? prefill.notice || "Company and job description filled from the saved job."
      : ""
  );

  const requestRef = useRef(request);
  requestRef.current = request;

  const drafts = draftsState.track === track ? draftsState.items : [];
  const draftsLoading =
    draftsState.track === track ? draftsState.loading : true;
  const draftsError = draftsState.track === track ? draftsState.error : "";

  useEffect(() => {
    if (prefill) onPrefillApplied?.();
  }, [prefill, onPrefillApplied]);

  useEffect(() => {
    let active = true;

    requestRef
      .current(`/api/resume-drafts?track=${encodeURIComponent(track)}`)
      .then((data) => {
        if (!active) return;

        setDraftsState({
          track,
          items: Array.isArray(data.drafts) ? data.drafts : [],
          loading: false,
          error: ""
        });
      })
      .catch((err) => {
        if (!active) return;

        setDraftsState({
          track,
          items: [],
          loading: false,
          error: err.message
        });
      });

    return () => {
      active = false;
    };
  }, [track]);

  function updateProfile(field, value) {
    setProfile((current) => ({ ...current, [field]: value }));
  } // end updateProfile

  function toggleEmphasis(area) {
    setEmphasis((current) =>
      current.includes(area)
        ? current.filter((item) => item !== area)
        : [...current, area]
    );
  } // end toggleEmphasis

  function openDraft(draft) {
    setDraftId(draft._id);
    setCompany(draft.company);
    setRole(draft.role);
    setJobDescription(draft.jobDescription);
    setResume(draft.resume);
    setEmphasis(Array.isArray(draft.emphasis) ? draft.emphasis : []);
    setError("");
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  } // end openDraft

  function resetForm() {
    setCompany("");
    setRole("");
    setJobDescription("");
    setResume("");
    setDraftId("");
    setEmphasis([]);
    setError("");
    setNotice("");
  } // end resetForm

  async function generate(event) {
    event?.preventDefault();
    if (generating) return;

    if (!company.trim() || !role.trim() || !jobDescription.trim()) {
      setError("Add the company, role, and pasted job info first.");
      return;
    }

    if (!resumeText.trim()) {
      setError(
        "Paste your current resume or background text below first — the builder rewrites it for this job."
      );
      return;
    }

    setGenerating(true);
    setError("");
    setNotice("");

    try {
      const data = await request("/api/resume-drafts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          track,
          company,
          role,
          jobDescription,
          resumeText,
          profile,
          emphasis
        })
      });

      const draft = data.draft;
      setDraftId(draft._id);
      setResume(draft.resume);
      setDraftsState((current) => ({
        ...current,
        track,
        items: [
          draft,
          ...current.items.filter((item) => item._id !== draft._id)
        ]
      }));
      setNotice("Tailored resume generated and saved to your drafts.");
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  } // end generate

  async function saveEdits() {
    if (!draftId) {
      setError("Generate a resume before saving edits.");
      return;
    }

    if (!resume.trim()) {
      setError("The resume is empty.");
      return;
    }

    if (resume.length > MAX_DRAFT_LENGTH) {
      setError("The resume is too long. Trim it under 12,000 characters.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const data = await request(
        `/api/resume-drafts/${encodeURIComponent(draftId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ resume, company, role })
        }
      );

      const draft = data.draft;
      setDraftsState((current) => ({
        ...current,
        track,
        items: current.items.map((item) =>
          item._id === draft._id ? draft : item
        )
      }));
      setNotice("Edits saved.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  } // end saveEdits

  async function deleteDraft(id) {
    if (!id) return;

    setDeletingId(id);
    setError("");
    setNotice("");

    try {
      await request(`/api/resume-drafts/${encodeURIComponent(id)}`, {
        method: "DELETE"
      });

      setDraftsState((current) => ({
        ...current,
        track,
        items: current.items.filter((item) => item._id !== id)
      }));

      if (draftId === id) {
        setDraftId("");
        setResume("");
      }

      setNotice("Draft deleted.");
    } catch (err) {
      setError(err.message);
    } finally {
      setDeletingId("");
    }
  } // end deleteDraft

  async function copyResume() {
    if (!resume.trim()) {
      setError("Nothing to copy yet — generate or open a draft first.");
      return;
    }

    try {
      await navigator.clipboard.writeText(
        contactHeader(profile) ? `${contactHeader(profile)}\n\n${resume}` : resume
      );
      setNotice("Resume copied to clipboard.");
    } catch {
      setError("Could not copy. Select the text and copy manually.");
    }
  } // end copyResume

  function downloadResume() {
    if (!resume.trim()) {
      setError("Nothing to download yet — generate or open a draft first.");
      return;
    }

    const header = contactHeader(profile);
    const body = header ? `${header}\n\n${resume}` : resume;
    const blob = new Blob([body], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `${safeName(`${company} ${role}`)}-resume.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setNotice("Resume downloaded as a text file.");
  } // end downloadResume

  const wordCount = resume.trim()
    ? resume.trim().split(/\s+/).length
    : 0;

  return (
    <section aria-label="Resume builder">
      <h2>
        <FileText size={22} aria-hidden="true" />
        Resume builder: {trackLabel}
      </h2>
      <p>
        Paste the company and job information, keep your background text
        current, and generate a tailored resume. Drafts are saved to your
        account so you can edit, copy, and download them later.
      </p>
      <p>
        The resume only uses what you enter here. Check every claim before you
        send it — the builder reorders and rewords, it does not add facts.
      </p>

      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}

      {notice && (
        <p role="status" className="cover-notice">
          {notice}
        </p>
      )}

      <form className="cover-form" onSubmit={generate}>
        <div className="cover-grid">
          <div>
            <label htmlFor="rb-company">Company</label>
            <input
              id="rb-company"
              type="text"
              maxLength={MAX_COMPANY_LENGTH}
              value={company}
              onChange={(event) => setCompany(event.target.value)}
              placeholder="Company name"
            />
          </div>
          <div>
            <label htmlFor="rb-role">Job title</label>
            <input
              id="rb-role"
              type="text"
              maxLength={MAX_ROLE_LENGTH}
              value={role}
              onChange={(event) => setRole(event.target.value)}
              placeholder="Role you are applying for"
            />
          </div>
        </div>

        <label htmlFor="rb-job-info">Company / job description</label>
        <textarea
          id="rb-job-info"
          rows={10}
          maxLength={MAX_JOB_LENGTH}
          value={jobDescription}
          onChange={(event) => setJobDescription(event.target.value)}
          placeholder="Paste the job posting, company blurb, or both here."
        />

        <label htmlFor="rb-background">Your background / resume text</label>
        <textarea
          id="rb-background"
          rows={8}
          maxLength={MAX_RESUME_LENGTH}
          value={resumeText}
          onChange={(event) => onResumeTextChange(event.target.value)}
          placeholder="Paste resume text or describe your relevant projects."
        />
        <div className="cover-actions">
          <button
            type="button"
            className="secondary"
            onClick={() => onResumeTextChange(starterTextFor(track))}
          >
            Use {trackLabel} starter background
          </button>
        </div>

        <fieldset className="cover-emphasis">
          <legend>Also emphasize (optional)</legend>
          <p>
            Blend real skills from other fields into the resume — e.g. keep
            audio or AI tooling visible for a hybrid role. Leave empty for a
            single-focus resume.
          </p>
          <div className="cover-emphasis-options">
            {EMPHASIS_OPTIONS.map(([value, label]) => (
              <label key={value} className="cover-emphasis-option">
                <input
                  type="checkbox"
                  checked={emphasis.includes(value)}
                  onChange={() => toggleEmphasis(value)}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <details className="cover-contact">
          <summary>Contact details added when you copy or download</summary>
          <div className="cover-grid">
            <div>
              <label htmlFor="rb-name">Full name</label>
              <input
                id="rb-name"
                type="text"
                value={profile.fullName}
                onChange={(event) =>
                  updateProfile("fullName", event.target.value)
                }
              />
            </div>
            <div>
              <label htmlFor="rb-email">Email</label>
              <input
                id="rb-email"
                type="email"
                value={profile.email}
                onChange={(event) =>
                  updateProfile("email", event.target.value)
                }
              />
            </div>
            <div>
              <label htmlFor="rb-phone">Phone</label>
              <input
                id="rb-phone"
                type="text"
                value={profile.phone}
                onChange={(event) =>
                  updateProfile("phone", event.target.value)
                }
              />
            </div>
            <div>
              <label htmlFor="rb-location">Location</label>
              <input
                id="rb-location"
                type="text"
                value={profile.location}
                onChange={(event) =>
                  updateProfile("location", event.target.value)
                }
              />
            </div>
          </div>
          <label htmlFor="rb-links">Links</label>
          <input
            id="rb-links"
            type="text"
            value={profile.links}
            onChange={(event) => updateProfile("links", event.target.value)}
          />
        </details>

        <div className="cover-actions">
          <button type="submit" disabled={generating}>
            {generating ? "Writing resume..." : "Generate tailored resume"}
          </button>
          <button type="button" className="secondary" onClick={resetForm}>
            Start over
          </button>
        </div>
      </form>

      {resume && (
        <section className="cover-result" aria-label="Generated resume">
          <h2>Your draft</h2>
          <p>
            {wordCount} words
            {draftId ? " · saved to your drafts" : ""}
          </p>
          <label htmlFor="rb-resume-text">Edit your resume</label>
          <textarea
            id="rb-resume-text"
            className="cover-letter-text"
            rows={20}
            maxLength={MAX_DRAFT_LENGTH}
            value={resume}
            onChange={(event) => setResume(event.target.value)}
          />
          <div className="cover-actions">
            <button
              type="button"
              onClick={saveEdits}
              disabled={saving || !draftId}
            >
              {saving ? "Saving..." : "Save changes"}
            </button>
            <button type="button" className="secondary" onClick={copyResume}>
              <Copy size={18} aria-hidden="true" />
              Copy
            </button>
            <button
              type="button"
              className="secondary"
              onClick={downloadResume}
            >
              <Download size={18} aria-hidden="true" />
              Download .txt
            </button>
          </div>
        </section>
      )}

      <section aria-label="Saved resume drafts">
        <h2>Saved drafts</h2>

        {draftsLoading && <p>Loading drafts...</p>}

        {draftsError && (
          <p role="alert" className="error">
            {draftsError}
          </p>
        )}

        {!draftsLoading && !draftsError && drafts.length === 0 && (
          <p>No tailored resumes saved for this track yet.</p>
        )}

        {drafts.length > 0 && (
          <table className="applications-table">
            <thead>
              <tr>
                <th>Role</th>
                <th>Company</th>
                <th>Updated</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {drafts.map((draft) => (
                <tr
                  key={draft._id}
                  className={draftId === draft._id ? "app-row-open" : ""}
                >
                  <td>
                    <strong>{draft.role}</strong>
                  </td>
                  <td>{draft.company}</td>
                  <td>{formatDate(draft.updatedAt || draft.createdAt)}</td>
                  <td className="app-actions">
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => openDraft(draft)}
                      aria-current={draftId === draft._id ? "true" : undefined}
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => deleteDraft(draft._id)}
                      disabled={deletingId === draft._id}
                      aria-label={`Delete resume for ${draft.role} at ${draft.company}`}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </section>
  );
} // end ResumeBuilderView
