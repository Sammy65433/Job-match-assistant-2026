import { postedDateInfo } from "../listingKeys.js";
import {
  employmentTypeLabel,
  seniorityLabel,
  workModeLabel
} from "../jobFields.js";

function ageLabel(value) {
  const raw =
    value?.postedAt ||
    value?.publishedAt ||
    value?.postedDate ||
    value?.publicationDate ||
    value?.date ||
    value?.createdAt;

  if (!raw) return "";

  const time = Date.parse(raw);

  if (!Number.isFinite(time)) return "";

  const days = Math.max(0, Math.floor((Date.now() - time) / 86400000));

  if (days === 0) return "Today";
  if (days === 1) return "1d ago";
  if (days < 30) return `${days}d ago`;

  return "";
} // end ageLabel

export default function JobFacts({ job, mode = "" }) {
  const postInfo = postedDateInfo(job);
  const posted = ageLabel(job) || postInfo.label || "";

  const rows = [
    ["Pay", job.salary || "Not listed"],
    ["Location", job.location || "Not specified"],
    ["Work mode", workModeLabel(job, mode) || "Not specified"],
    ["Seniority", seniorityLabel(job)],
    ["Employment type", employmentTypeLabel(job) || "Not specified"],
    ["Posted", posted || "Date not provided"],
    ["Source", job.source || "Not listed"]
  ];

  return (
    <section className="job-facts" aria-label="Listing details">
      <dl>
        {rows.map(([label, value]) => (
          <div className="job-fact" key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
} // end JobFacts
