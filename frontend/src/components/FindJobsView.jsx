import BoardImport from "./BoardImport.jsx";
import ExternalJobBoards from "../ExternalJobBoards.jsx";
import JobResults from "../JobResults.jsx";
import JobSearchForm from "../JobSearchForm.jsx";

export default function FindJobsView({
  track,
  mode,
  area,
  industry,
  level,
  skillText,
  loading,
  jobs,
  warnings,
  error,
  searched,
  updatedAt,
  refreshHours,
  doneReasonsByListing,
  savedStatusByKey,
  manualDoneIds,
  offlineIds,
  skipRecords,
  viewedIds,
  canMarkDone,
  onMarkViewed,
  onToggleDone,
  onToggleOffline,
  onSkipJob,
  onShowSimilar,
  onJobScored,
  onSkillChange,
  onModeChange,
  onAreaChange,
  onIndustryChange,
  onLevelChange,
  onSubmit,
  onSave,
  onApply,
  onAddFoundJob,
  onWriteCoverLetter,
  onWriteResume,
  onEditSkills,
  onResearchCompany,
  onToggleSkill,
  highlightJobKey = "",
  onHighlightDone,
  yearsText = "",
  onYearsChange,
  resumeText,
  request
}) {
  return (
    <>
      <JobSearchForm
        track={track}
        mode={mode}
        area={area}
        industry={industry}
        level={level}
        skillText={skillText}
        loading={loading}
        onSkillChange={onSkillChange}
        onModeChange={onModeChange}
        onAreaChange={onAreaChange}
        onIndustryChange={onIndustryChange}
        onLevelChange={onLevelChange}
        onYearsChange={onYearsChange}
        yearsText={yearsText}
        onSubmit={onSubmit}
      />

      <ExternalJobBoards
        key={track}
        track={track}
        mode={mode}
        area={area}
        yearsText={yearsText}
        jobs={jobs}
        searched={searched}
        loading={loading}
        onAddFoundJob={onAddFoundJob}
        onSave={onSave}
        onApply={onApply}
        doneReasonsByListing={doneReasonsByListing}
        manualDoneIds={manualDoneIds}
        offlineIds={offlineIds}
        skipRecords={skipRecords}
        canMarkDone={canMarkDone}
        onToggleDone={onToggleDone}
        onToggleOffline={onToggleOffline}
        onSkipJob={onSkipJob}
        onJobScored={onJobScored}
        skillText={skillText}
        request={request}
      />

      <BoardImport track={track} skillText={skillText} yearsText={yearsText} request={request} />

      <section id="job-results" aria-label="Real job results">
        <JobResults
          track={track}
          mode={mode}
          jobs={jobs}
          warnings={warnings}
          loading={loading}
          error={error}
          searched={searched}
          updatedAt={updatedAt}
          refreshHours={refreshHours}
          onSave={onSave}
          onApply={onApply}
          doneReasonsByListing={doneReasonsByListing}
          savedStatusByKey={savedStatusByKey}
          manualDoneIds={manualDoneIds}
          offlineIds={offlineIds}
          skipRecords={skipRecords}
          viewedIds={viewedIds}
          canMarkDone={canMarkDone}
          onMarkViewed={onMarkViewed}
          onToggleDone={onToggleDone}
          onToggleOffline={onToggleOffline}
          onSkipJob={onSkipJob}
          onShowSimilar={onShowSimilar}
          onJobScored={onJobScored}
          onWriteCoverLetter={onWriteCoverLetter}
          onWriteResume={onWriteResume}
          onEditSkills={onEditSkills}
          onResearchCompany={onResearchCompany}
          onToggleSkill={onToggleSkill}
          highlightJobKey={highlightJobKey}
          onHighlightDone={onHighlightDone}
          yearsText={yearsText}
          resumeText={resumeText}
          skillText={skillText}
          request={request}
        />
      </section>
    </>
  );
}
