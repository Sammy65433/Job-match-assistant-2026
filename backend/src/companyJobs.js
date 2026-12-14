import { COMPANY_BOARDS } from "../data/companyBoards.js";
import { cached } from "./cache.js";
import { getAllBoardJobs } from "./boards.js";
import { HOUR_MS } from "./config.js";

const MAX_JOBS = 12;

const PATH_TOKEN_SOURCES = [
  { ats: "greenhouse", re: /greenhouse\.io\/([A-Za-z0-9_-]+)/i },
  { ats: "lever", re: /lever\.co\/([A-Za-z0-9_-]+)/i },
  { ats: "ashby", re: /ashbyhq\.com\/([A-Za-z0-9_-]+)/i },
  { ats: "workable", re: /workable\.com\/([A-Za-z0-9_-]+)/i },
  { ats: "smartrecruiters", re: /smartrecruiters\.com\/([A-Za-z0-9_-]+)/i }
];

const SUBDOMAIN_SOURCES = [
  { ats: "teamtailor", re: /([a-z0-9-]+)\.teamtailor\.com/i },
  { ats: "recruitee", re: /([a-z0-9-]+)\.recruitee\.com/i }
];

function boardFromUrl(url) {
  const value = String(url || "");

  for (const { ats, re } of PATH_TOKEN_SOURCES) {
    const match = value.match(re);

    if (match) {
      return { ats, token: match[1] };
    } // end if match
  } // end for path sources

  for (const { ats, re } of SUBDOMAIN_SOURCES) {
    const match = value.match(re);

    if (match) {
      return { ats, token: match[1] };
    } // end if match
  } // end for subdomain sources

  return null;
} // end boardFromUrl

function boardsForJob({ company, url }) {
  const boards = [];
  const seen = new Set();
  const fromUrl = boardFromUrl(url);

  if (fromUrl) {
    boards.push({
      ats: fromUrl.ats,
      token: fromUrl.token,
      name: String(company || "Company").slice(0, 150)
    });
    seen.add(`${fromUrl.ats}:${fromUrl.token}`);
  } // end if url board

  const wanted = String(company || "").trim().toLowerCase();

  if (wanted) {
    for (const board of COMPANY_BOARDS) {
      const key = `${board.ats}:${board.token}`;

      if (
        board.name.toLowerCase() === wanted &&
        !seen.has(key)
      ) {
        boards.push(board);
        seen.add(key);
      } // end if name match
    } // end for boards
  } // end if company

  return boards;
} // end boardsForJob

function slim(job) {
  return {
    id: job.id,
    title: job.title || "",
    company: job.company || "",
    location: job.location || "",
    postedAt: job.postedAt || "",
    url: job.url || "",
    source: job.source || ""
  };
} // end slim

function byNewest(a, b) {
  return String(b.postedAt || "").localeCompare(String(a.postedAt || ""));
} // end byNewest

export async function getCompanyJobs({ company, url }) {
  const boards = boardsForJob({ company, url });

  if (boards.length === 0) {
    return { company: company || "", jobs: [], supported: false };
  } // end if no board

  const key = `company-jobs-${boards
    .map((board) => `${board.ats}:${board.token}`)
    .join("+")}`;

  return cached(key, HOUR_MS, async () => {
    const { jobs, errors } = await getAllBoardJobs(boards);
    const wantedUrl = String(url || "");

    const others = jobs
      .filter((job) => job && typeof job.url === "string")
      .filter((job) => !wantedUrl || job.url !== wantedUrl)
      .map(slim)
      .sort(byNewest)
      .slice(0, MAX_JOBS);

    return {
      company: company || boards[0].name || "",
      jobs: others,
      errors,
      supported: true,
      note:
        others.length === 0 && errors.length > 0
          ? errors.join("; ")
          : ""
    };
  });
} // end getCompanyJobs
