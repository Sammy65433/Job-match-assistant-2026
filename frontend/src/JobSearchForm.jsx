import { AREAS, INDUSTRIES, LEVELS, MODES, TRACKS } from "./tracks.js";

export default function JobSearchForm({
  track,
  mode,
  area,
  industry,
  level,
  skillText,
  loading,
  onSkillChange,
  onModeChange,
  onAreaChange,
  onIndustryChange,
  onLevelChange,
  yearsText = "",
  onYearsChange,
  onSubmit
}) {
  return (
    <form onSubmit={onSubmit}>
      <label htmlFor="skills">
        {TRACKS[track].label} skills, separated by commas
      </label>
      <textarea
        id="skills"
        rows={4}
        value={skillText}
        onChange={(event) => onSkillChange(event.target.value)}
      />

      <label htmlFor="years-experience">
        Years of experience in this field (optional)
      </label>
      <input
        id="years-experience"
        type="number"
        min="0"
        max="50"
        step="1"
        inputMode="numeric"
        value={yearsText}
        onChange={(event) => onYearsChange?.(event.target.value)}
        placeholder="e.g. 15"
      />

      <label htmlFor="work-mode">Work type</label>
      <select
        id="work-mode"
        value={mode}
        onChange={(event) => onModeChange(event.target.value)}
      >
        {TRACKS[track].modes.map((value) => (
          <option key={value} value={value}>
            {MODES[value]}
          </option>
        ))}
      </select>

      {mode !== "remote" && (
        <>
          <label htmlFor="search-area">Search area</label>
          <select
            id="search-area"
            value={area}
            onChange={(event) => onAreaChange(event.target.value)}
          >
            {Object.entries(AREAS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </>
      )}

      <label htmlFor="industry">Industry</label>
      <select
        id="industry"
        value={industry}
        onChange={(event) => onIndustryChange(event.target.value)}
      >
        <option value="">All industries</option>
        {Object.entries(INDUSTRIES).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>

      <label htmlFor="level">Level</label>
      <select
        id="level"
        value={level}
        onChange={(event) => onLevelChange(event.target.value)}
      >
        <option value="">All levels</option>
        {Object.entries(LEVELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>

      <p>
        Your skills are used to estimate a 1.0–10.0 fit score on each
        listing and to compare saved jobs. They do not filter results.
        Salary filtering is not available for the current sources.
      </p>
      <button type="submit" disabled={loading}>
        {loading ? "Searching..." : "Find real jobs"}
      </button>
    </form>
  );
}