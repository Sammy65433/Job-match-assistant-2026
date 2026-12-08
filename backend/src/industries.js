/* Industry detection for discovered listings.
 * Patterns run against title + company + location + description so a
 * "Software Engineer" at a hospital still surfaces under Healthcare.
 * Order matters: the first matching groups win ties when a listing
 * could plausibly belong to more than one industry.
 */

const INDUSTRY_PATTERNS = [
  [
    "healthcare",
    /\b(health\s?care|healthtech|medical|medtech|pharmaceuticals?|pharma\b|biotech|hospital|hospitals|clinic|clinical|patient|dental|dentistry|telehealth|life sciences|health insurance|nursing|caregiver|digital health)\b/i
  ],
  [
    "finance",
    /\b(finance|financial|fintech|banking|banks?\b|insurance|insurtech|investment|investments|capital markets|asset management|wealth management|accounting|audit|trading|payments?|lending|mortgage|credit union|accounting|treasury)\b/i
  ],
  [
    "government",
    /\b(government|federal|public sector|municipal|state agency|civilian|govtech|public health department)\b/i
  ],
  [
    "aerospace",
    /\b(aerospace|defense|defence|military|space systems|satellite|satellites|aviation|uav|drone)\b/i
  ],
  [
    "energy",
    /\b(energy|utilities|utility|renewable|renewables|solar|wind (?:energy|power)|oil and gas|oil & gas|power generation|smart grid|cleantech|climate tech)\b/i
  ],
  [
    "education",
    /\b(education|edtech|ed tech|schools?\b|university|universities|college|colleges|k-?12|online learning|distance learning|lms\b|tutoring|edutech)\b/i
  ],
  [
    "nonprofit",
    /\b(non-?profit|ngo\b|charity|charitable|foundation|social impact|humanitarian|philanthropy)\b/i
  ],
  [
    "travel",
    /\b(travel|hospitality|hotels?\b|tourism|airlines?|cruises?|restaurants?|food service|hospitality|lodging)\b/i
  ],
  [
    "retail",
    /\b(retail|e-?commerce|consumer goods|grocery|supermarket|marketplace|apparel|fashion|merchandise|department store)\b/i
  ],
  [
    "media",
    /\b(media|entertainment|streaming|gaming|video games|film|movies|music|publishing|news|broadcast|advertising|adtech|martech|podcast)\b/i
  ],
  [
    "real_estate",
    /\b(real estate|proptech|property management|realtor|realty)\b/i
  ],
  [
    "manufacturing",
    /\b(manufacturing|industrial|automotive|automobile|logistics|supply chain|warehouse|robotics|hardware|semiconductor)\b/i
  ],
  [
    "technology",
    /\b(software|saas|cloud|cybersecurity|information security|infosec|devops|it services?|technology|semiconductor|artificial intelligence|machine learning)\b/i
  ]
]; // end INDUSTRY_PATTERNS

export const INDUSTRIES = INDUSTRY_PATTERNS.map(([key]) => key);

export const INDUSTRY_LABELS = {
  healthcare: "Healthcare & medical",
  finance: "Finance & banking",
  government: "Government & public sector",
  aerospace: "Aerospace & defense",
  energy: "Energy & utilities",
  education: "Education",
  nonprofit: "Nonprofit",
  travel: "Travel & hospitality",
  retail: "Retail & e-commerce",
  media: "Media & entertainment",
  real_estate: "Real estate",
  manufacturing: "Manufacturing & industrial",
  technology: "Software & IT"
};

export function detectIndustries(job) {
  const text = [job?.title, job?.company, job?.location, job?.description]
    .filter((part) => typeof part === "string" && part.trim())
    .join(" ")
    .slice(0, 30000);

  if (!text) return [];

  return INDUSTRY_PATTERNS.filter(([, pattern]) => pattern.test(text)).map(
    ([key]) => key
  );
} // end detectIndustries
