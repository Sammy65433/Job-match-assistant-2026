import { useState } from "react";
import { ClipboardPaste } from "lucide-react";
import FitExplainer from "./FitExplainer.jsx";
import JobQualifications from "./JobQualifications.jsx";
import { fitForScore, formatScore } from "../tracks.js";
import { parsePastedListing } from "../listingPaste.js";

export default function PreviewJobView({
  track,
  title,
  company,
  description,
  requiredSkillText,
  previewLoading,
  saving,
  formError,
  customMatch,
  resumeText,
  skillText,
  listingUrl,
  salaryText,
  appliedNow,
  sourceHint,
  jobSummary,
  enriching,
  request,
  onTitleChange,
  onCompanyChange,
  onDescriptionChange,
  onRequiredSkillChange,
  onListingUrlChange,
  onSalaryChange,
  onAppliedChange,
  onSubmit,
  onSave,
  onEnrich,
  onEditSkills
}) {
  const fit = customMatch ? fitForScore(customMatch.score) : null;
  const [pasteOpen, setPasteOpen] = useState(false);
  const [rawPaste, setRawPaste] = useState("");
  const [pasteNote, setPasteNote] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [importing, setImporting] = useState(false);
  const [linkNote, setLinkNote] = useState("");

  function applyParsedFields(parsed) {
    const filled = [];

    if (parsed.title) {
      onTitleChange(parsed.title);
      filled.push("title");
    } // end if title
    if (parsed.company) {
      onCompanyChange(parsed.company);
      filled.push("company");
    } // end if company
    if (parsed.description) {
      onDescriptionChange(parsed.description);
      filled.push("description");
    } // end if description
    if (parsed.requiredSkills) {
      onRequiredSkillChange(parsed.requiredSkills);
      filled.push("required skills");
    } // end if skills
    if (parsed.url) {
      onListingUrlChange(parsed.url);
      filled.push("listing URL");
    } // end if url
    if (parsed.salary) {
      onSalaryChange(parsed.salary);
      filled.push("pay");
    } // end if salary

    return filled;
  } // end applyParsedFields

  function fillFromPaste() {
    const parsed = parsePastedListing(rawPaste);
    const filled = applyParsedFields(parsed);

    setPasteNote(
      filled.length
        ? `Filled in ${filled.join(", ")} — summarizing, finding salary, and grading...`
        : "Could not find a job title in that text. Try pasting the listing page contents."
    );

    if (parsed.title && parsed.description && onEnrich) {
      void onEnrich({
        title: parsed.title,
        company: parsed.company || "",
        description: parsed.description
      });
    }
  } // end fillFromPaste

  async function fillFromLink() {
    const url = linkUrl.trim();

    if (!url) return;

    setImporting(true);
    setLinkNote("");

    try {
      const data = await request("/api/job-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url })
      });

      if (data.job) {
        const job = data.job;
        const parsed = {
          title: job.title,
          company: job.company,
          description: job.description,
          requiredSkills: Array.isArray(job.requiredSkills)
            ? job.requiredSkills.join(", ")
            : "",
          url: job.url || url,
          salary: job.salary || ""
        };
        const filled = applyParsedFields(parsed);

        setLinkNote(
          filled.length
            ? `Imported from the link — filled in ${filled.join(", ")}. Review the fields, then grade.`
            : "The page loaded but no job fields were found. Try pasting the listing text instead."
        );

        if (parsed.title && parsed.description && onEnrich) {
          void onEnrich({
            title: parsed.title,
            company: parsed.company || "",
            description: parsed.description
          });
        }
        return;
      } // end if job

      if (data.rawText) {
        const parsed = parsePastedListing(data.rawText);
        const filled = applyParsedFields(parsed);

        setLinkNote(
          filled.length
            ? `Read the page text — filled in ${filled.join(", ")}. Review the fields, then grade.`
            : "The page loaded but no job fields were found. Try pasting the listing text instead."
        );

        if (parsed.title && parsed.description && onEnrich) {
          void onEnrich({
            title: parsed.title,
            company: parsed.company || "",
            description: parsed.description
          });
        }
        return;
      } // end if rawText

      setLinkNote("No job details found on that page.");
    } catch (error) {
      setLinkNote(error.message || "Could not import that link.");
    } finally {
      setImporting(false);
    }
  } // end fillFromLink

  return (
    <section aria-label="Custom job preview">
      <h2>
        <ClipboardPaste size={22} aria-hidden="true" />
        Preview a pasted job
      </h2>
      <p>
        Found a job outside this app? Enter its title, company, description,
        and required skills below. The preview compares those required skills
        with your editable career-track skill list and gives a 1.0–10.0 fit
        score. It is a screening estimate, not proof that you qualify. You can
        save the job afterward.
      </p>

      {sourceHint && (
        <p role="status" className="cover-notice">
          Adding a job found on {sourceHint}. Enter the details yourself —
          nothing is imported from the board.
        </p>
      )}

      <p>
        Enter required skills from the listing. This preview uses your editable
        skills, not verified resume evidence.
      </p>

      <div className="smart-paste">
        <label htmlFor="job-link-url">
          Paste a job link — the page is read and the fields below are filled
          in for you to review.
        </label>
        <div className="paste-score-actions">
          <input
            id="job-link-url"
            type="url"
            value={linkUrl}
            placeholder="https://jobright.ai/jobs/info/... or any job posting link"
            onChange={(event) => setLinkUrl(event.target.value)}
          />
          <button
            type="button"
            onClick={fillFromLink}
            disabled={importing || !linkUrl.trim()}
          >
            {importing ? "Importing..." : "Fill from link"}
          </button>
        </div>
        {linkNote && <p className="fit-note">{linkNote}</p>}
      </div>

      <div className="smart-paste">
        <button
          type="button"
          className="secondary"
          onClick={() => setPasteOpen((open) => !open)}
        >
          {pasteOpen ? "Hide smart paste" : "Paste the whole listing"}
        </button>
        {pasteOpen && (
          <div className="smart-paste-box">
            <label htmlFor="smart-paste-text">
              Copy the entire job listing page (or paste its text) and drop it
              here — title, company, description, skills, and link are filled
              in for you to review.
            </label>
            <textarea
              id="smart-paste-text"
              rows={6}
              value={rawPaste}
              onChange={(event) => setRawPaste(event.target.value)}
              placeholder="Paste everything you copied from the job board..."
            />
            <div className="paste-score-actions">
              <button
                type="button"
                onClick={fillFromPaste}
                disabled={!rawPaste.trim()}
              >
                Fill in fields
              </button>
            </div>
            {pasteNote && <p className="fit-note">{pasteNote}</p>}
          </div>
        )}
      </div>

      <form onSubmit={onSubmit}>
        <label htmlFor="job-title">Job title</label>
        <input
          id="job-title"
          required
          value={title}
          onChange={(event) => onTitleChange(event.target.value)}
        />

        <label htmlFor="company">Company</label>
        <input
          id="company"
          required
          value={company}
          onChange={(event) => onCompanyChange(event.target.value)}
        />

        <label htmlFor="description">Job description</label>
        <textarea
          id="description"
          required
          rows={5}
          value={description}
          onChange={(event) => onDescriptionChange(event.target.value)}
        />

        <label htmlFor="required-skills">
          Required skills, separated by commas
        </label>
        <textarea
          id="required-skills"
          required
          rows={2}
          value={requiredSkillText}
          onChange={(event) => onRequiredSkillChange(event.target.value)}
        />

        <label htmlFor="listing-url">Listing URL (optional)</label>
        <input
          id="listing-url"
          type="url"
          value={listingUrl}
          placeholder="https://..."
          onChange={(event) => onListingUrlChange(event.target.value)}
        />

        <label htmlFor="listing-salary">Pay / salary (optional)</label>
        <input
          id="listing-salary"
          type="text"
          maxLength={300}
          value={salaryText}
          placeholder="$120,000 - $150,000 or whatever the listing says"
          onChange={(event) => onSalaryChange(event.target.value)}
        />

        <label className="checkbox-label" htmlFor="already-applied">
          <input
            id="already-applied"
            type="checkbox"
            checked={appliedNow}
            onChange={(event) => onAppliedChange(event.target.checked)}
          />
          I already applied to this job
        </label>

        <button type="submit" disabled={previewLoading || enriching}>
          {previewLoading ? "Checking..." : "Preview match"}
        </button>
        <button
          type="button"
          className="secondary"
          onClick={() => onEnrich?.()}
          disabled={enriching || !title.trim() || !description.trim()}
        >
          {enriching
            ? "Summarizing & grading..."
            : "✨ Summarize, salary & grade"}
        </button>
      </form>

      {formError && (
        <p role="alert" className="error">
          {formError}
        </p>
      )}

      {jobSummary && (
        <p className="fit-note">
          <strong>Summary:</strong> {jobSummary}
        </p>
      )}

      {customMatch && (
        <article className="job">
          <h3>
            {customMatch.title} · {customMatch.company}
          </h3>
          {fit ? (
            <div className={`fit-card fit-${fit.tone}`}>
              <div className="fit-score-row">
                <span className="fit-score">
                  {formatScore(customMatch.score)}
                </span>
                <span className="fit-scale">/ 10</span>
              </div>
              <div>
                <strong className="fit-label">{fit.label}</strong>
                <p className="fit-tagline">
                  {fit.tagline}
                  {customMatch.reason
                    ? ` ${customMatch.reason}`
                    : " This is a screening estimate, not proof of qualification."}
                </p>
              </div>
            </div>
          ) : (
            <p>Add at least one required skill to get a fit score.</p>
          )}
          <JobQualifications
            matchedSkills={customMatch.matchedSkills}
            missingSkills={customMatch.missingSkills}
            onEditSkills={onEditSkills}
          />

          <FitExplainer
            track={track}
            title={customMatch.title}
            company={customMatch.company}
            description={description}
            resumeText={resumeText}
            skillText={skillText}
            matchScore={customMatch.score}
            matchedSkills={customMatch.matchedSkills || []}
            missingSkills={customMatch.missingSkills || []}
            request={request}
          />
        </article>
      )}

      <button type="button" onClick={onSave} disabled={saving}>
        {saving ? "Saving..." : "Save pasted job"}
      </button>
    </section>
  );
}
