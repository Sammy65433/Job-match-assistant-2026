/* Perk detection for the Explore page. Haystack shows perk filters with live
 * counts; we detect common perks from listing text since sources don't provide
 * structured perk data.
 */

export const PERKS = [
  {
    id: "mental-health",
    label: "Mental health support",
    pattern: /mental health|emotional health|counseling|counselling|wellness program|employee assistance/i
  },
  {
    id: "learning",
    label: "Learning budget",
    pattern: /learning (budget|stipend|allowance)|education (budget|assistance|reimbursement|stipend)|tuition|professional development|training budget/i
  },
  {
    id: "retirement",
    label: "401(k) match",
    pattern: /401\s*\(?k\)?|retirement (plan|savings|contribution)|pension|superannuation/i
  },
  {
    id: "equity",
    label: "Equity",
    pattern: /\bequity\b|stock options?|share options?|rsus?\b|ownership stake/i
  },
  {
    id: "bonus",
    label: "Bonus scheme",
    pattern: /\bbonus(es)?\b|performance (pay|bonus|incentive)|commission/i
  },
  {
    id: "flexible-hours",
    label: "Flexible hours",
    pattern: /flexible (hours|schedule|working|work arrangements?)|flexitime|results[- ]only/i
  },
  {
    id: "unlimited-pto",
    label: "Unlimited holiday",
    pattern: /unlimited (pto|vacation|holiday|time off|leave)|flexible (pto|vacation|holiday)|generous (pto|vacation|holiday|time off)/i
  },
  {
    id: "relocation",
    label: "Relocation support",
    pattern: /relocation (assistance|support|package|allowance|benefit)|relocation bonus/i
  },
  {
    id: "health",
    label: "Health insurance",
    pattern: /health (insurance|care|plan|coverage|benefits?)|medical (insurance|coverage|benefits?)|dental (insurance|coverage)|vision (insurance|coverage)/i
  }
];

const PERK_TEXT_LIMIT = 12000;

export function jobPerks(job) {
  const text = `${job?.title || ""}\n${String(job?.description || "").slice(0, PERK_TEXT_LIMIT)}`;

  return PERKS.filter((perk) => perk.pattern.test(text)).map(
    (perk) => perk.id
  );
} // end jobPerks

export function perkLabel(id) {
  return PERKS.find((perk) => perk.id === id)?.label || id;
} // end perkLabel
