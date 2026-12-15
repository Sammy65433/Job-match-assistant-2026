import { useId, useState } from "react";

import { parseBoardRows } from "../boardImport.js";
import { fitForScore, formatScore, parseSkills } from "../tracks.js";
import PasteScoreBox from "./PasteScoreBox.jsx";

/* Bulk import for the Per Scholas career board (or any table-style listing
 * page). Paste the copied table, rows are parsed client-side, scored by the
 * same engine as Find real jobs, and thin listings can be rescored one at a
 * time with the full description.
 */
export default function BoardImport({ track, skillText, yearsText = "", request }) {
  const inputId = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [jobs, setJobs] = useState(null);
  const [showAll, setShowAll] = useState(false);

  async function doImport() {
    const rows = parseBoardRows(text);
    if (!rows.length) {
      setError(
        "No job rows recognized. Copy the whole table (including the header row) from the board and paste it here."
      );
      setJobs(null);
      return;
    } // end if no rows

    setLoading(true);
    setError("");
    setNotice("");
    setJobs(null);

    try {
      const data = await request("/api/board-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          track,
          skills: [
            ...parseSkills(skillText),
            ...(/^\d{1,2}$/.test(String(yearsText).trim())
              ? [`experience:${String(yearsText).trim()}`]
              : [])
          ],
          rows
        })
      });
      setJobs(data.jobs || []);
      setNotice(
        `Imported ${data.count} listing${data.count === 1 ? "" : "s"} — sorted by match score. Rows marked "thin" only had table fields; use "Paste description to score" on a row for a real score.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    } // end finally
  } // end doImport

  if (!open) {
    return (
      <button type="button" className="secondary" onClick={() => setOpen(true)}>
        Import school job board
      </button>
    );
  } // end if closed

  const visible = showAll ? jobs : (jobs || []).slice(0, 50);

  return (
    <div className="paste-score" style={{ marginBottom: 12 }}>
      <label htmlFor={inputId}>
        Paste the job board table (select all rows on the portal, copy, paste here)
      </label>
      <textarea
        id={inputId}
        rows={6}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Copy the listings table from the Per Scholas career portal and paste it here."
      />
      <div className="paste-score-actions">
        <button type="button" onClick={doImport} disabled={loading || !text.trim()}>
          {loading ? "Importing..." : "Import & score"}
        </button>
        <button type="button" className="secondary" onClick={() => setOpen(false)}>
          Close
        </button>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {notice && <p className="fit-note">{notice}</p>}
      {jobs && (
        <div style={{ marginTop: 10 }}>
          {visible.map((job, i) => {
            const fit = typeof job.matchScore === "number" ? fitForScore(job.matchScore) : null;
            return (
              <div
                key={job.id || i}
                style={{
                  borderTop: "1px solid var(--border, #333)",
                  padding: "8px 0",
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "4px 12px",
                  alignItems: "baseline"
                }}
              >
                <strong style={{ minWidth: 220 }}>
                  {i + 1}. {job.title}
                </strong>
                <span className="muted">
                  {[job.company, job.location, job.workplace, job.pay, job.deadline ? `due ${job.deadline}` : ""]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                <span style={{ marginLeft: "auto" }}>
                  {typeof job.matchScore === "number" ? (
                    <span className="badge" title={fit ? fit.label : ""}>
                      {formatScore(job.matchScore)}/10{fit ? ` — ${fit.label}` : ""}
                    </span>
                  ) : (
                    <span className="muted" style={{ fontSize: 12 }}>
                      thin listing
                    </span>
                  )}
                </span>
                {typeof job.matchScore === "number" && (
                  <div style={{ width: "100%", fontSize: 12 }} className="muted">
                    Meets: {job.matchedSkills.join(", ") || "none"} · Missing:{" "}
                    {job.missingSkills.join(", ") || "none"}
                  </div>
                )}
                <div style={{ width: "100%" }}>
                  <PasteScoreBox track={track} title={job.title} skillText={skillText} yearsText={yearsText} request={request} />
                </div>
              </div>
            );
          })}
          {jobs.length > 50 && (
            <button type="button" className="secondary" onClick={() => setShowAll(!showAll)}>
              {showAll ? "Show top 50" : `Show all ${jobs.length}`}
            </button>
          )}
        </div>
      )}
    </div>
  );
} // end BoardImport
