import { useState } from "react";

import { SKIP_REASONS } from "./skipReasons.js";

export default function SkipJobControls({ job, reason, canMarkDone, onSkipJob }) {
  const [picking, setPicking] = useState(false);

  function choose(value) {
    onSkipJob?.(job, value);
    if (value) setPicking(false);
  } // end choose

  return (
    <>
      {reason ? (
        <>
          <button
            type="button"
            className="secondary"
            onClick={() => setPicking((current) => !current)}
            disabled={!canMarkDone}
            title="Change why you are not applying"
          >
            Change reason
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => onSkipJob?.(job, "")}
            disabled={!canMarkDone}
            title="Remove the not-applying marker"
          >
            Undo skip
          </button>
        </>
      ) : (
        <button
          type="button"
          className="secondary"
          onClick={() => setPicking(true)}
          disabled={!canMarkDone}
          title={
            canMarkDone
              ? "Mark that you looked at this but are not applying"
              : "Sign in to save this marker"
          }
        >
          Not applying
        </button>
      )}
      {picking && (
        <span className="skip-picker">
          <select
            value={reason}
            onChange={(event) => choose(event.target.value)}
            autoFocus
            aria-label="Reason for not applying"
          >
            <option value="">Pick a reason…</option>
            {SKIP_REASONS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="secondary"
            onClick={() => setPicking(false)}
          >
            Cancel
          </button>
        </span>
      )}
    </>
  );
} // end SkipJobControls
