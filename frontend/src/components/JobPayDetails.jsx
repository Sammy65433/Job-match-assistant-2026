import { formatSalaryAmount, formatSalaryRange, parseSalaryInfo } from "../salary.js";

export default function JobPayDetails({ job }) {
  const info = parseSalaryInfo(job);

  if (!info) return null;

  const money = (value) => formatSalaryAmount(value, info.currency);
  const hasRange = info.min !== null && info.max !== null;
  const single = info.min ?? info.max;

  return (
    <section className="pay-details" aria-label="Pay details">
      <h4>Pay details</h4>

      {hasRange && (
        <>
          <p className="pay-line">
            The minimum salary is <strong>{money(info.min)}</strong>
          </p>
          <p className="pay-line">
            The maximum salary is <strong>{money(info.max)}</strong>
          </p>
        </>
      )}

      {!hasRange && single !== null && (
        <p className="pay-line">
          {info.min !== null ? "Minimum salary" : "Maximum salary"}:{" "}
          <strong>{money(single)}</strong>
        </p>
      )}

      <p className="pay-range">
        <strong>{formatSalaryRange(info) || info.raw}</strong>
      </p>

      <dl className="pay-facts">
        <div>
          <dt>Total pay</dt>
          <dd>Employer provided</dd>
        </div>
        {info.midpoint !== null && (
          <div>
            <dt>Estimated midpoint</dt>
            <dd>
              {money(info.midpoint)}
              {info.period ? ` ${payPeriodLabel(info.period)}` : ""}{" "}
              <span className="pay-estimate">estimate</span>
            </dd>
          </div>
        )}
      </dl>

      <p className="fit-note">
        Parsed from the listing text — confirm the exact terms on the source
        site before applying.
      </p>
    </section>
  );
} // end JobPayDetails

function payPeriodLabel(period) {
  return {
    hourly: "per hour",
    daily: "per day",
    weekly: "per week",
    monthly: "per month",
    yearly: "per year"
  }[period] || "";
} // end payPeriodLabel
