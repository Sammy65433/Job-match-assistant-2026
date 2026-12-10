import { useState } from "react";

import { RESUME_STARTERS as STARTER_TEXT } from "./resumeStarters.js";

const MAX_RESUME_LENGTH = 20000;
const MAX_JOB_LENGTH = 15000;
const MAX_REQUIREMENTS = 30;
const MAX_REQUIREMENT_LENGTH = 300;

const ATS_SECTIONS = [
  { label: "Experience", pattern: /\b(experience|work history|employment)\b/i },
  { label: "Education", pattern: /\b(education|degree|university|college)\b/i },
  { label: "Skills", pattern: /\b(skills|technical skills|technologies)\b/i },
  { label: "Projects", pattern: /\b(projects|project experience)\b/i }
];

export default function ResumeComparison({
  trackId,
  trackLabel,
  request,
  resumeText,
  onResumeTextChange
}) {
  const [requirementText, setRequirementText] = useState("");
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [jobDescription, setJobDescription] = useState("");
  const [fullResult, setFullResult] = useState(null);
  const [fullLoading, setFullLoading] = useState(false);
  const [fullError, setFullError] = useState("");

  const [targetRole, setTargetRole] = useState("");
  const [draft, setDraft] = useState("");
  const [draftNotice, setDraftNotice] = useState("");

  const requirements = requirementText
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const tooMany = requirements.length > MAX_REQUIREMENTS;
  const tooLong = requirements.some(
    (line) => line.length > MAX_REQUIREMENT_LENGTH
  );

  function atsReadiness() {
    const text = String(resumeText || "").trim();
    if (!text) return null;
    const words = text.split(/\s+/).filter(Boolean).length;
    const foundSections = ATS_SECTIONS.filter((s) => s.pattern.test(text)).map((s) => s.label);
    const missingSections = ATS_SECTIONS.filter((s) => !s.pattern.test(text)).map((s) => s.label);
    const hasEmail = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text);
    const hasPhone = /(\+?\d[\d\s().-]{7,}\d)/.test(text);
    const hasBullets = /(^|\n)\s*[-*•]/.test(text);
    const hasLongLines = text.split(/\n/).some((line) => line.length > 180);
    const tips = [];
    if (!hasEmail) tips.push("Add a contact email if you want this resume to be application-ready.");
    if (!hasPhone) tips.push("Add a phone number or contact method if appropriate.");
    if (missingSections.length) tips.push(`Consider clear section headings: ${missingSections.join(", ")}.`);
    if (words < 120) tips.push("Resume text looks short; add concrete project/experience evidence you actually have.");
    if (!hasBullets) tips.push("Use bullet points for readable, scannable experience/project evidence.");
    if (hasLongLines) tips.push("Some lines are very long; shorter bullets are easier for humans and ATS parsers to scan.");
    if (/\t{2,}| {6,}/.test(text)) tips.push("Avoid heavy spacing/tables; simple text formatting is safer for ATS parsing.");
    return { words, foundSections, missingSections, hasEmail, hasPhone, hasBullets, hasLongLines, tips };
  }

  const ats = atsReadiness();

  function downloadText(filename, content) {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  } // end downloadText

  function printDraft() {
    const text = String(draft || "").trim();
    if (!text) {
      setDraftNotice("Build or paste a resume draft first.");
      return;
    }
    const frame = document.createElement("iframe");
    frame.style.position = "fixed";
    frame.style.width = "0";
    frame.style.height = "0";
    frame.style.opacity = "0";
    frame.setAttribute("aria-hidden", "true");
    document.body.appendChild(frame);
    const doc = frame.contentDocument;
    if (!doc) {
      frame.remove();
      setDraftNotice("Could not open the print view.");
      return;
    }
    const escapeHtml = (value) => String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
    doc.open();
    doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>Resume draft</title>
      <style>body{font-family:Arial,sans-serif;margin:40px;color:#111;line-height:1.45}
      h1{font-size:20px;margin:0 0 16px}pre{white-space:pre-wrap;font:inherit;margin:0}</style></head>
      <body><h1>Resume draft (review before use)</h1><pre>${escapeHtml(text)}</pre></body></html>`);
    doc.close();
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 1000);
  } // end printDraft

  function buildResumeDraft() {
    const resume = String(resumeText || "").trim();
    if (!resume) {
      setDraftNotice("Add resume evidence text first.");
      return;
    }

    const role = String(targetRole || "").trim() || (trackLabel ? `${trackLabel} role` : "Target role");
    const matched = Array.isArray(fullResult?.matched) ? fullResult.matched : [];
    const missing = Array.isArray(fullResult?.notFound) ? fullResult.notFound : [];
    const lines = resume
      .split(/\n+/)
      .map((line) => line.replace(/^[\s\-•*]+/, "").trim())
      .filter((line) => line.length >= 25);
    const evidence = [];
    const seen = new Set();
    for (const line of lines) {
      const lower = line.toLowerCase();
      const hasMatch = matched.length === 0 || matched.some((skill) => lower.includes(String(skill).toLowerCase()));
      if (!hasMatch) continue;
      const key = lower;
      if (seen.has(key)) continue;
      seen.add(key);
      evidence.push(line);
      if (evidence.length >= 8) break;
    }
    const fallbackEvidence = evidence.length > 0 ? evidence : lines.slice(0, 6);

    const atsTips = ats?.tips?.length ? ats.tips : ["No major formatting issues detected by the basic ATS check."];
    const sectionText = [
      `${role.toUpperCase()} — RESUME DRAFT`,
      "",
      "SUMMARY (edit this; only keep what is true)",
      `- Targeting a ${role}.`,
      matched.length > 0
        ? `- Resume evidence includes keywords found in the job description: ${matched.join(", ")}.`
        : "- Add a short summary based only on your real experience and projects.",
      "- [Add 1-2 honest impact/project statements from your own experience.]",
      "",
      "SKILLS (from your resume/job match; remove anything you cannot support)",
      matched.length > 0 ? `- Matched keywords: ${matched.join(", ")}` : "- Matched keywords: Run a full job description comparison to see matches.",
      missing.length > 0 ? `- Job keywords not found in resume (only add if true): ${missing.join(", ")}` : "- Job keywords not found in resume: none detected, or run comparison first.",
      "",
      "RELEVANT EVIDENCE (copied from your resume text; edit/reorder)",
      ...(fallbackEvidence.length > 0 ? fallbackEvidence.map((line) => `- ${line}`) : ["- [Paste real project/experience bullets from your resume.]"]),
      "",
      "ATS READINESS NOTES (heuristic)",
      ...atsTips.map((tip) => `- ${tip}`),
      "",
      "CHECK BEFORE USING",
      "- Do not add skills, employers, dates, metrics, or credentials you do not have.",
      "- Tailor wording to the job description only when it matches your real evidence.",
      "- Save as PDF for submission when the employer asks for a PDF."
    ].join("\n");

    setDraft(sectionText);
    setDraftNotice("Draft built from your resume text and current job-match/ATS signals. Review and edit before using.");
  } // end buildResumeDraft

  async function importResume(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    setError("");
    setFullError("");
    setResults(null);
    setFullResult(null);

    try {
      if (file.size > 5_000_000) {
        throw new Error("Choose a file under 5 MB.");
      }

      const extension = file.name.split(".").pop()?.toLowerCase();
      let text = "";

      if (extension === "txt") {
        text = await file.text();
      } else if (extension === "docx") {
        const mammoth = await import("mammoth/mammoth.browser");
        const result = await mammoth.extractRawText({
          arrayBuffer: await file.arrayBuffer()
        });
        text = result.value;
      } else if (extension === "pdf") {
        const pdfjs = await import("pdfjs-dist");
        const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
        pdfjs.GlobalWorkerOptions.workerSrc = worker.default;

        const pdf = await pdfjs.getDocument({
          data: new Uint8Array(await file.arrayBuffer())
        }).promise;

        const pages = [];
        for (let number = 1; number <= pdf.numPages; number++) {
          const page = await pdf.getPage(number);
          const content = await page.getTextContent();
          pages.push(content.items.map((item) => item.str || "").join(" "));
        }
        text = pages.join("\n");
      } else {
        throw new Error("Choose a .txt, .docx, or .pdf resume.");
      }

      text = text.trim();
      if (!text) {
        throw new Error("No selectable text found. Scanned PDFs need OCR.");
      }
      if (text.length > MAX_RESUME_LENGTH) {
        throw new Error(`Resume exceeds ${MAX_RESUME_LENGTH} characters.`);
      }

      onResumeTextChange(text);
    } catch (err) {
      setError(err.message || "Could not read the resume.");
    } finally {
      event.target.value = "";
    }
  }

  function fillStarterText() {
    onResumeTextChange(STARTER_TEXT[trackId] || "");
    setResults(null);
    setFullResult(null);
    setError("");
    setFullError("");
  }

  async function compare(event) {
    event.preventDefault();

    if (!resumeText.trim() || requirements.length === 0) {
      setError("Add resume text and at least one job requirement.");
      return;
    }
    if (tooMany) {
      setError(`Use ${MAX_REQUIREMENTS} requirements or fewer.`);
      return;
    }
    if (tooLong) {
      setError(
        `Keep each requirement under ${MAX_REQUIREMENT_LENGTH} characters.`
      );
      return;
    }

    setLoading(true);
    setError("");
    setResults(null);

    try {
      const data = await request("/api/resume/compare-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeText, requirements })
      });
      setResults(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function compareFullDescription(event) {
    event.preventDefault();

    if (!resumeText.trim() || !jobDescription.trim()) {
      setFullError("Add resume text and a full job description.");
      return;
    }

    setFullLoading(true);
    setFullError("");
    setFullResult(null);

    try {
      const data = await request("/api/resume/full-description", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resumeText,
          jobDescription,
          track: trackId
        })
      });
      setFullResult(data);
    } catch (err) {
      setFullError(err.message);
    } finally {
      setFullLoading(false);
    }
  }

  function clearAll() {
    onResumeTextChange("");
    setRequirementText("");
    setJobDescription("");
    setResults(null);
    setFullResult(null);
    setError("");
    setFullError("");
    setDraft("");
    setDraftNotice("");
    setTargetRole("");
  }

  return (
    <section aria-label="Resume comparison">
      <h2>Resume evidence check: {trackLabel}</h2>
      <p>
        Import or paste resume text. Compare it with a full job description
        below, or check specific requirements one phrase per line. These are
        screening hints, not proof of qualification.
      </p>
      <p>
        Comparison sends text to your configured backend. It is not saved by
        these checks. Remove personal contact details before comparing if you
        do not want them sent.
      </p>

      <div className="job ats-readiness" aria-label="ATS readiness check">
        <h3>ATS readiness check (heuristic)</h3>
        <p className="fit-note">
          This is a simple formatting/keyword-structure check, not a real employer ATS score.
        </p>
        {!ats ? (
          <p>Add resume text to see ATS readiness hints.</p>
        ) : (
          <>
            <p><strong>Word count:</strong> {ats.words}</p>
            <p><strong>Detected sections:</strong> {ats.foundSections.join(", ") || "None detected"}</p>
            <p><strong>Contact signals:</strong> {ats.hasEmail ? "email found" : "email not found"} · {ats.hasPhone ? "phone found" : "phone not found"}</p>
            {ats.tips.length > 0 ? (
              <>
                <p><strong>Suggestions:</strong></p>
                <ul className="ats-tips">
                  {ats.tips.map((tip) => <li key={tip}>{tip}</li>)}
                </ul>
              </>
            ) : (
              <p>No major formatting issues detected by this basic check.</p>
            )}
          </>
        )}
      </div>

      <button type="button" onClick={fillStarterText}>
        Use {trackLabel} starter text
      </button>
      <label htmlFor="resume-file">Import resume (.txt, .docx, .pdf)</label>
      <input
        id="resume-file"
        type="file"
        accept=".txt,.docx,.pdf"
        onChange={importResume}
      />
      <label htmlFor="resume-text">Resume evidence text</label>
      <textarea
        id="resume-text"
        rows={8}
        maxLength={MAX_RESUME_LENGTH}
        value={resumeText}
        onChange={(event) => {
          onResumeTextChange(event.target.value);
          setResults(null);
          setFullResult(null);
        }}
      />

      <form onSubmit={compareFullDescription}>
        <label htmlFor="full-job-description">Full job description</label>
        <textarea
          id="full-job-description"
          rows={10}
          maxLength={MAX_JOB_LENGTH}
          value={jobDescription}
          onChange={(event) => {
            setJobDescription(event.target.value);
            setFullResult(null);
          }}
        />
        <button type="submit" disabled={fullLoading}>
          {fullLoading ? "Comparing..." : "Compare full description"}
        </button>
      </form>

      {fullError && (
        <p role="alert" className="error">
          {fullError}
        </p>
      )}
      {fullResult && (
        <div className="job" role="status">
          <h3>
            {fullResult.percentage === null
              ? "Not enough recognized keywords to calculate a percentage"
              : `${fullResult.percentage}% keyword overlap`}
          </h3>
          <p>
            Matched in resume: {fullResult.matched.join(", ") || "None"}
          </p>
          <p>
            Mentioned in listing, not found in resume:{" "}
            {fullResult.notFound.join(", ") || "None"}
          </p>
          <p>{fullResult.note}</p>
        </div>
      )}

      <form onSubmit={compare}>
        <label htmlFor="requirement-text">
          Specific job requirements, one per line
        </label>
        <textarea
          id="requirement-text"
          rows={5}
          value={requirementText}
          onChange={(event) => {
            setRequirementText(event.target.value);
            setResults(null);
          }}
        />
        <p>
          {requirements.length} requirement(s) entered
          {tooMany && ` (maximum ${MAX_REQUIREMENTS})`}
        </p>
        <button type="submit" disabled={loading}>
          {loading ? "Checking..." : "Check resume for these phrases"}
        </button>
        <button type="button" onClick={clearAll}>
          Clear
        </button>
      </form>

      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {results && (
        <div>
          {results.requirements.map((item, index) => (
            <article key={`${item.requirement}-${index}`} className="job">
              <h3>{item.requirement}</h3>
              <p>
                <strong>
                  {item.exactPhraseFound
                    ? "Phrase found in resume"
                    : "Phrase not found"}
                </strong>
              </p>
              <p>{item.explanation}</p>
            </article>
          ))}
          <p>{results.note}</p>
        </div>
      )}

      <div className="job resume-builder" aria-label="Build resume draft">
        <h3>Build a resume draft (from your evidence)</h3>
        <p className="fit-note">
          This creates an editable draft using your pasted resume text plus the current job-match/ATS signals.
          It does not invent experience, skills, dates, or metrics. Review and edit before using.
        </p>
        <label htmlFor="target-role">Target role / job title (optional)</label>
        <input
          id="target-role"
          type="text"
          value={targetRole}
          onChange={(event) => setTargetRole(event.target.value)}
          placeholder={trackLabel ? `${trackLabel} role` : "Target role"}
        />
        <div className="filter-actions">
          <button type="button" onClick={buildResumeDraft}>Build draft from my resume</button>
          <button
            type="button"
            className="secondary"
            onClick={() => downloadText("resume-draft.txt", draft || "")}
            disabled={!draft.trim()}
          >
            Download TXT
          </button>
          <button
            type="button"
            className="secondary"
            onClick={printDraft}
            disabled={!draft.trim()}
          >
            Print / Save as PDF
          </button>
        </div>
        {draftNotice && <p role="status">{draftNotice}</p>}
        <label htmlFor="resume-draft">Resume draft (editable)</label>
        <textarea
          id="resume-draft"
          rows={14}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Build a draft, then edit it here..."
        />
      </div>
    </section>
  );
}
