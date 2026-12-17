import dns from "node:dns/promises";
import { generateGeminiText } from "./gemini.js";

const FETCH_TIMEOUT_MS = 15000;
const MAX_REDIRECTS = 5;
const MAX_BODY_BYTES = 4 * 1024 * 1024;
const MAX_TEXT_CHARS = 20000;

const PRIVATE_HOST_RE =
  /^(localhost|.*\.localhost|.*\.local|.*\.internal|.*\.lan|.*\.home|.*\.corp)$/i;

function isPrivateIp(address) {
  const ip = String(address).toLowerCase();

  if (ip === "::1" || ip === "::" || ip.startsWith("fc") || ip.startsWith("fd") || ip.startsWith("fe80")) {
    return true;
  }

  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return false;

  const [a, b] = parts;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127)
  );
} // end isPrivateIp

async function assertPublicUrl(rawUrl) {
  let url;

  try {
    url = new URL(rawUrl);
  } catch {
    throw new JobImportError("That does not look like a valid URL.", 400);
  } // end try/catch

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new JobImportError("Only http and https links are supported.", 400);
  }

  if (url.username || url.password) {
    throw new JobImportError("URLs with embedded credentials are not allowed.", 400);
  }

  const host = url.hostname.toLowerCase();

  if (PRIVATE_HOST_RE.test(host)) {
    throw new JobImportError("That link points to a private address.", 400);
  }

  let addresses;

  try {
    addresses = await dns.lookup(host, { all: true });
  } catch {
    throw new JobImportError("Could not resolve that link's domain.", 400);
  } // end try/catch

  if (!addresses.length || addresses.some(({ address }) => isPrivateIp(address))) {
    throw new JobImportError("That link points to a private address.", 400);
  }

  return url;
} // end assertPublicUrl

async function fetchPage(rawUrl) {
  let current = await assertPublicUrl(rawUrl);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const response = await fetch(current, {
      redirect: "manual",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9"
      }
    });

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");

      if (!location) break;

      current = await assertPublicUrl(new URL(location, current).toString());
      continue;
    }

    if (!response.ok) {
      throw new JobImportError(
        `The job page returned ${response.status}. It may block automated access.`,
        502
      );
    }

    const contentType = response.headers.get("content-type") || "";

    if (!/text\/html|application\/xhtml/i.test(contentType)) {
      throw new JobImportError(
        "That link does not point to an HTML job page.",
        422
      );
    }

    const declared = Number(response.headers.get("content-length") || 0);

    if (declared > MAX_BODY_BYTES) {
      throw new JobImportError("The job page is too large to import.", 422);
    }

    const buffer = Buffer.from(await response.arrayBuffer());

    if (buffer.length > MAX_BODY_BYTES) {
      throw new JobImportError("The job page is too large to import.", 422);
    }

    return {
      html: buffer.toString("utf8"),
      finalUrl: current.toString()
    };
  } // end for redirects

  throw new JobImportError("Too many redirects.", 502);
} // end fetchPage

function decodeEntities(text) {
  return String(text || "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 && n < 0x110000
        ? String.fromCodePoint(n)
        : "";
    });
} // end decodeEntities

function htmlToText(html) {
  return decodeEntities(
    String(html || "")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<\/(p|div|li|ul|ol|br|h[1-6]|tr|section|article)>/gi, "\n")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/[ \t]+/g, " ")
      .replace(/\n\s*\n+/g, "\n")
  ).trim();
} // end htmlToText

function asString(value, max = 20000) {
  if (typeof value === "string") return value.trim().slice(0, max);
  if (Array.isArray(value)) return asString(value[0], max);
  if (value && typeof value === "object") return asString(value.name || value["@value"], max);
  return "";
} // end asString

function extractJsonLdJobs(html) {
  const jobs = [];
  const blockRe = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;

  while ((match = blockRe.exec(html)) !== null) {
    let data;

    try {
      data = JSON.parse(match[1].trim());
    } catch {
      continue;
    }

    const stack = Array.isArray(data) ? [...data] : [data];

    while (stack.length) {
      const node = stack.pop();

      if (!node || typeof node !== "object") continue;

      if (Array.isArray(node["@graph"])) stack.push(...node["@graph"]);

      const type = node["@type"];
      const types = Array.isArray(type) ? type : [type];

      if (types.some((t) => String(t).toLowerCase() === "jobposting")) {
        jobs.push(node);
      }
    }
  }

  return jobs;
} // end extractJsonLdJobs

function salaryFromJsonLd(baseSalary) {
  if (!baseSalary) return "";
  const value = Array.isArray(baseSalary) ? baseSalary[0] : baseSalary;

  if (!value || typeof value !== "object") return asString(value, 300);

  const currency = asString(value.currency, 10);
  const min = value.minValue ?? value.value?.minValue;
  const max = value.maxValue ?? value.value?.maxValue;
  const valueOnly = value.value;

  if (min != null || max != null) {
    const fmt = (n) => Number(n).toLocaleString("en-US");
    const range =
      min != null && max != null
        ? `${fmt(min)} - ${fmt(max)}`
        : min != null
          ? `from ${fmt(min)}`
          : `up to ${fmt(max)}`;
    return `${currency ? `${currency} ` : ""}${range}`.trim();
  }

  if (valueOnly != null && typeof valueOnly === "object") {
    return salaryFromJsonLd({ ...valueOnly, currency: valueOnly.currency || currency });
  }

  if (valueOnly != null) return `${currency ? `${currency} ` : ""}${valueOnly}`.trim();

  return "";
} // end salaryFromJsonLd

function locationFromJsonLd(jobLocation) {
  const loc = Array.isArray(jobLocation) ? jobLocation[0] : jobLocation;

  if (!loc || typeof loc !== "object") return asString(loc, 300);

  const address = loc.address;

  if (address && typeof address === "object") {
    const parts = [
      asString(address.addressLocality, 100),
      asString(address.addressRegion, 100),
      asString(address.addressCountry, 100)
    ].filter(Boolean);

    if (parts.length) return parts.join(", ");
  }

  return asString(address, 300) || asString(loc.name, 300);
} // end locationFromJsonLd

function jobFromJsonLd(node, finalUrl) {
  const description = htmlToText(asString(node.description, 60000));
  const title = asString(node.title, 300);

  if (!title || !description) return null;

  const hiringOrg = node.hiringOrganization;
  const company =
    asString(hiringOrg?.name ?? hiringOrg, 200) ||
    asString(node.occupationalCategory, 0) ||
    "";

  return {
    title,
    company,
    description: description.slice(0, MAX_TEXT_CHARS),
    url: asString(node.url, 2000) || finalUrl,
    location: locationFromJsonLd(node.jobLocation),
    employmentType: asString(node.employmentType, 100),
    salary: salaryFromJsonLd(node.baseSalary),
    postedAt: asString(node.datePosted, 60),
    requiredSkills: []
  };
} // end jobFromJsonLd

function stripJsonFence(text) {
  return String(text || "")
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
} // end stripJsonFence

function parseGeminiJson(text) {
  const cleaned = stripJsonFence(text);
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");

  if (start === -1 || end <= start) return null;

  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
} // end parseGeminiJson

function jobFromGemini(pageText, finalUrl) {
  const trimmed = String(pageText || "").slice(0, MAX_TEXT_CHARS);

  if (!trimmed) return null;

  const prompt = `Extract the job posting from this web page text and reply with ONLY a JSON object (no markdown, no commentary) using exactly these keys:
{"title": string, "company": string, "description": string, "location": string, "salary": string, "requiredSkills": string[]}

Rules:
- title: the exact job title. company: the hiring company name.
- description: the full job description as plain text (responsibilities, requirements, qualifications). Keep it under 12000 characters.
- requiredSkills: up to 15 concrete skills/tools/technologies the posting asks for.
- salary: pay range as written, or "" if absent. location: work location as written, or "".
- If the page is not a job posting, reply with {"error": "not a job posting"}.

Page text:
"""
${trimmed}
"""`;

  return generateGeminiText({
    system:
      "You extract structured job posting data from web pages. Reply with raw JSON only.",
    prompt,
    maxOutputTokens: 4000,
    temperature: 0.1,
    timeoutMs: 45000
  }).then(({ text }) => {
    const parsed = parseGeminiJson(text);

    if (!parsed || parsed.error) return null;

    const title = asString(parsed.title, 300);
    const description = asString(parsed.description, MAX_TEXT_CHARS);

    if (!title || !description) return null;

    const skills = Array.isArray(parsed.requiredSkills)
      ? parsed.requiredSkills
          .map((s) => asString(s, 100))
          .filter(Boolean)
          .slice(0, 15)
      : [];

    return {
      title,
      company: asString(parsed.company, 200),
      description,
      url: finalUrl,
      location: asString(parsed.location, 300),
      employmentType: "",
      salary: asString(parsed.salary, 300),
      postedAt: "",
      requiredSkills: skills
    };
  });
} // end jobFromGemini

export class JobImportError extends Error {
  constructor(message, status = 500) {
    super(message);
    this.name = "JobImportError";
    this.status = status;
  } // end constructor
} // end JobImportError

export async function importJobFromUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    throw new JobImportError("A job link is required.", 400);
  }

  const trimmed = rawUrl.trim().slice(0, 2000);
  const { html, finalUrl } = await fetchPage(trimmed);

  const jsonLdJobs = extractJsonLdJobs(html);

  for (const node of jsonLdJobs) {
    const job = jobFromJsonLd(node, finalUrl);

    if (job) return { job, source: "jsonld" };
  }

  const pageText = htmlToText(html);

  try {
    const job = await jobFromGemini(pageText, finalUrl);

    if (job) return { job, source: "gemini" };
  } catch (error) {
    if (error instanceof JobImportError) throw error;
    console.warn("Job import Gemini extraction failed:", error.message);
  }

  if (pageText.length >= 200) {
    return {
      job: null,
      source: "text",
      rawText: pageText.slice(0, MAX_TEXT_CHARS)
    };
  }

  throw new JobImportError(
    "Could not find job details on that page. Try copying the listing text instead.",
    422
  );
} // end importJobFromUrl
