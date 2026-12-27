export default function JobQualifications({
  matchedSkills = [],
  missingSkills = [],
  onEditSkills,
  onToggleSkill
}) {
  const matched = (Array.isArray(matchedSkills) ? matchedSkills : []).filter(
    Boolean
  );
  const missing = (Array.isArray(missingSkills) ? missingSkills : []).filter(
    Boolean
  );

  if (!matched.length && !missing.length) return null;

  const interactive = typeof onToggleSkill === "function";

  return (
    <section
      className="qualifications-box"
      aria-label="Your qualifications for this job"
    >
      <div className="qual-head">
        <h4>Your qualifications for this job</h4>
        <div className="qual-actions">
          {interactive && (
            <span className="qual-hint">
              Click a skill to add or remove it on your profile
            </span>
          )}
          {onEditSkills && (
            <button type="button" className="secondary" onClick={onEditSkills}>
              Edit
            </button>
          )}
        </div>
      </div>

      {matched.length > 0 && (
        <ul className="qual-list qual-meets">
          {matched.map((skill) =>
            interactive ? (
              <li key={skill}>
                <button
                  type="button"
                  className="skill-chip meets qual-chip"
                  onClick={() => onToggleSkill(skill, true)}
                  title="On your profile — click to remove it"
                >
                  ✓ {skill}
                </button>
              </li>
            ) : (
              <li key={skill}>
                <span className="qual-check" aria-hidden="true">
                  ✓
                </span>
                {skill}
              </li>
            )
          )}
        </ul>
      )}

      {missing.length > 0 && (
        <>
          <p className="qual-sub">Do you also have these qualifications?</p>
          <ul className="qual-list qual-missing">
            {missing.map((skill) =>
              interactive ? (
                <li key={skill}>
                  <button
                    type="button"
                    className="skill-chip missing qual-chip"
                    onClick={() => onToggleSkill(skill, false)}
                    title="Not on your profile — click to add it"
                  >
                    + {skill}
                  </button>
                </li>
              ) : (
                <li key={skill}>
                  <span className="qual-mark" aria-hidden="true">
                    ✕
                  </span>
                  {skill}
                </li>
              )
            )}
          </ul>
        </>
      )}
    </section>
  );
} // end JobQualifications
