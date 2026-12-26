/* Parses the pay info attached to a listing into structured fields for the
 * "Pay details" panel. Structured fields (salaryMin/salaryMax/salaryPeriod/
 * salaryCurrency) win when a source provides them; otherwise the display
 * string (job.salary) is parsed for amounts, currency, and pay period.
 */

const PERIOD_ALIASES = {
  hourly: "hourly",
  hr: "hourly",
  "per hour": "hourly",
  "/hr": "hourly",
  daily: "daily",
  "per day": "daily",
  "/day": "daily",
  weekly: "weekly",
  "per week": "weekly",
  "/wk": "weekly",
  "/week": "weekly",
  monthly: "monthly",
  "per month": "monthly",
  "/mo": "monthly",
  "/month": "monthly",
  yearly: "yearly",
  annual: "yearly",
  annually: "yearly",
  "per year": "yearly",
  "/yr": "yearly",
  "/year": "yearly"
};

const PERIOD_SUFFIX = {
  hourly: "/hr",
  daily: "/day",
  weekly: "/wk",
  monthly: "/mo",
  yearly: "/yr"
};

const MONEY_RE = /([$€£])\s?(\d[\d,]*(?:\.\d+)?)\s*([kK])?/g;
const CODE_RE = /\b(USD|CAD|EUR|GBP|AUD|INR)\b/i;

function detectPeriod(text) {
  const lower = ` ${String(text || "").toLowerCase()} `;

  for (const [alias, period] of Object.entries(PERIOD_ALIASES)) {
    if (lower.includes(alias)) return period;
  } // end for aliases

  return "";
} // end detectPeriod

const CURRENCY_SYMBOLS = {
  USD: "$",
  CAD: "C$",
  EUR: "€",
  GBP: "£",
  AUD: "A$",
  INR: "₹"
};

function currencySymbol(value) {
  const raw = String(value || "").toUpperCase();

  if (CURRENCY_SYMBOLS[raw]) return CURRENCY_SYMBOLS[raw];
  if (["$", "€", "£", "₹"].includes(raw)) return raw;

  return "$";
} // end currencySymbol

function detectCurrency(text, symbol) {
  const code = CODE_RE.exec(String(text || ""));

  if (code) return currencySymbol(code[1]);

  return currencySymbol(symbol || "$");
} // end detectCurrency

function amount(value) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : null;
} // end amount

function parseMoneyText(text) {
  const values = [];
  let symbol = "";
  let match;

  MONEY_RE.lastIndex = 0;

  while ((match = MONEY_RE.exec(text)) !== null) {
    if (!symbol) symbol = match[1];

    let value = Number(String(match[2]).replace(/,/g, ""));

    if (!Number.isFinite(value) || value <= 0) continue;

    if (match[3]) value *= 1000;

    values.push(value);
  } // end while money matches

  return { values, symbol };
} // end parseMoneyText

export function parseSalaryInfo(job) {
  if (!job || typeof job !== "object") return null;

  const structuredMin = amount(job.salaryMin);
  const structuredMax = amount(job.salaryMax);
  const hasStructured = structuredMin !== null || structuredMax !== null;

  const text = String(job.salary || "").trim();
  const { values, symbol } = text
    ? parseMoneyText(text)
    : { values: [], symbol: "" };

  const parsedMin = values.length ? Math.min(...values) : null;
  const parsedMax = values.length > 1 ? Math.max(...values) : null;

  const min = hasStructured ? structuredMin : parsedMin;
  const max = hasStructured ? structuredMax : parsedMax;

  if (min === null && max === null && !text) return null;

  const period =
    typeof job.salaryPeriod === "string" && PERIOD_SUFFIX[job.salaryPeriod]
      ? job.salaryPeriod
      : detectPeriod(text);

  const currency =
    typeof job.salaryCurrency === "string" && job.salaryCurrency
      ? currencySymbol(job.salaryCurrency)
      : detectCurrency(text, symbol);

  const midpoint =
    min !== null && max !== null && max > min ? (min + max) / 2 : null;

  return {
    min,
    max: max !== null && max !== min ? max : null,
    period,
    currency,
    midpoint,
    raw: text
  };
} // end parseSalaryInfo

export function formatSalaryAmount(value, currency = "$") {
  if (typeof value !== "number" || !Number.isFinite(value)) return "";

  try {
    return `${currency}${new Intl.NumberFormat([], {
      maximumFractionDigits: value % 1 === 0 ? 0 : 2
    }).format(value)}`;
  } catch {
    return `${currency}${value}`;
  }
} // end formatSalaryAmount

export function formatSalaryRange(info) {
  if (!info) return "";

  const suffix = PERIOD_SUFFIX[info.period] || "";
  const money = (value) => formatSalaryAmount(value, info.currency);

  if (info.min !== null && info.max !== null) {
    return `${money(info.min)} – ${money(info.max)}${suffix}`;
  } // end if range

  const single = info.min ?? info.max;

  if (single !== null) {
    return info.min !== null
      ? `From ${money(single)}${suffix}`
      : `Up to ${money(single)}${suffix}`;
  } // end if single

  return info.raw || "";
} // end formatSalaryRange
