export default function JobQualifications({
  matchedSkills = [],
  missingSkills = [],
  onEditSkills
}) {
  const matched = (Array.isArray(matchedSkills) ? matchedSkills : []).filter(
    Boolean
  );
  const missing = (Array.isArray(missingSkills) ? missingSkills : []).filter(
    Boolean
  );

  if (!matched.length && !missing.length) return null;

  return (
    <section
      className="qualifications-box"
      aria-label="Your qualifications for this job"
    >
      <div className="qual-head">
        <h4>Your qualifications for this job</h4>
        {onEditSkills && (
          <button type="button" className="secondary" onClick={onEditSkills}>
            Edit
          </button>
        )}
      </div>

      {matched.length > 0 && (
        <ul className="qual-list qual-meets">
          {matched.map((skill) => (
            <li key={skill}>
              <span className="qual-check" aria-hidden="true">
                ✓
              </span>
              {skill}
            </li>
          ))}
        </ul>
      )}

      {missing.length > 0 && (
        <>
          <p className="qual-sub">Do you also have these qualifications?</p>
          <ul className="qual-list qual-missing">
            {missing.map((skill) => (
              <li key={skill}>
                <span className="qual-mark" aria-hidden="true">
                  ✕
                </span>
                {skill}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
} // end JobQualifications
