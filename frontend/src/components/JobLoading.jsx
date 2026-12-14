export default function JobLoading() {
  return (
    <div className="loading-panel" role="status" aria-live="polite">
      <p className="loading-message">
        We&apos;re finding the perfect jobs for you 🔎
      </p>
      <div className="loading-bar" aria-hidden="true">
        <span className="loading-bar-fill" />
      </div>
      <p className="loading-sub">
        Checking every connected source — this can take up to a minute.
      </p>
    </div>
  );
} // end JobLoading
