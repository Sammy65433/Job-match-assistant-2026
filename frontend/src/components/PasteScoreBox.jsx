import { useId, useState } from "react";

import { fitForScore, formatScore, parseSkills } from "../tracks.js";

export default function PasteScoreBox({
  track,
  title,
  skillText,
  yearsText = "",
  request,
  onScored
}) {
  const inputId = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  async function score() {
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const data = await request("/api/matches/rescore", {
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
          title: String(title || "").slice(0, 150),
          description: text.trim().slice(0, 10000)
        })
      });
      setResult(data);
      onScored?.(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  } // end score

  const fit =
    result && typeof result.matchScore === "number"
      ? fitForScore(result.matchScore)
      : null;

  if (!open) {
    return (
      <button
        type="button"
        className="secondary"
        onClick={() => setOpen(true)}
      >
        Paste description to score
      </button>
    );
  } // end if closed

  return (
    <div className="paste-score">
      <label htmlFor={inputId}>
        Paste the full job description from the listing
      </label>
      <textarea
        id={inputId}
        rows={5}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Open the listing, copy its description, and paste it here."
      />
      <div className="paste-score-actions">
        <button
          type="button"
          onClick={score}
          disabled={loading || !text.trim()}
        >
          {loading ? "Scoring..." : "Get match score"}
        </button>
        <button
          type="button"
          className="secondary"
          onClick={() => setOpen(false)}
        >
          Close
        </button>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {result &&
        (typeof result.matchScore === "number" ? (
          <p className="fit-note paste-score-result">
            With your skills: <strong>{formatScore(result.matchScore)}/10</strong>
            {fit ? ` — ${fit.label}` : ""}. Meets:{" "}
            {result.matchedSkills.join(", ") || "none"} · Missing:{" "}
            {result.missingSkills.join(", ") || "none"}. Screening estimate
            from the pasted text.
          </p>
        ) : (
          <p className="fit-note">
            Still not enough recognized skill phrases — try pasting more of the
            listing text.
          </p>
        ))}
    </div>
  );
} // end PasteScoreBox
